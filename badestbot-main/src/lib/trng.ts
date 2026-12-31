// Entropy source for word generation.
//
// Raw randomness comes from the browser CSPRNG (crypto.getRandomValues) and is
// then whitened with PBKDF2-HMAC-SHA512 + AES-256-GCM (see ./whiten).
//
// The derivation runs in a Web Worker when available so 600k PBKDF2 iterations
// never block the UI; otherwise it falls back to inline execution.
import { whitenedBytes } from "./whiten";
import { AppError, reportError } from "./errors";

type Pending = {
  resolve: (b: Uint8Array) => void;
  reject: (e: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

/** A single derivation should never take this long; treat it as a hung worker. */
const WORKER_TIMEOUT_MS = 30_000;

let worker: Worker | null = null;
let workerBroken = false;
let nextId = 1;
const pending = new Map<number, Pending>();

function settle(id: number): Pending | undefined {
  const entry = pending.get(id);
  if (!entry) return undefined;
  clearTimeout(entry.timer);
  pending.delete(id);
  return entry;
}

function failAllPending(message: string) {
  for (const [id] of [...pending]) settle(id)?.reject(new Error(message));
  pending.clear();
}

function disposeWorker(message: string) {
  workerBroken = true;
  failAllPending(message);
  try {
    worker?.terminate();
  } catch (err) {
    reportError("trng.terminate", err);
  }
  worker = null;
}

function getWorker(): Worker | null {
  if (workerBroken || typeof window === "undefined" || typeof Worker === "undefined") return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL("./entropy.worker.ts", import.meta.url), { type: "module" });
    worker.addEventListener(
      "message",
      (event: MessageEvent<{ id: number; buffer?: ArrayBuffer; error?: string }>) => {
        const entry = settle(event.data?.id);
        if (!entry) return;
        if (event.data.buffer) entry.resolve(new Uint8Array(event.data.buffer));
        else entry.reject(new Error(event.data.error ?? "Entropy generation failed."));
      },
    );
    worker.addEventListener("messageerror", () => {
      reportError("trng.worker", new Error("Entropy worker sent an unreadable message."));
      disposeWorker("Entropy worker failed.");
    });
    worker.addEventListener("error", (event) => {
      reportError("trng.worker", (event as ErrorEvent).error ?? event);
      disposeWorker("Entropy worker failed.");
    });
    return worker;
  } catch (err) {
    reportError("trng.worker.create", err);
    workerBroken = true;
    return null;
  }
}

async function derive(total: number): Promise<Uint8Array> {
  if (!Number.isInteger(total) || total <= 0) {
    throw new AppError("Invalid entropy request.");
  }
  if (typeof crypto === "undefined" || !crypto.subtle) {
    throw new AppError("This browser does not support the Web Crypto API required to generate words.");
  }

  const w = getWorker();
  if (w) {
    try {
      return await new Promise<Uint8Array>((resolve, reject) => {
        const id = nextId++;
        const timer = setTimeout(() => {
          settle(id);
          reject(new Error("Entropy worker timed out."));
        }, WORKER_TIMEOUT_MS);
        pending.set(id, { resolve, reject, timer });
        try {
          w.postMessage({ id, total });
        } catch (err) {
          settle(id);
          reject(err instanceof Error ? err : new Error("Could not reach the entropy worker."));
        }
      });
    } catch (err) {
      // Worker unavailable or hung — fall back inline rather than fail a generation.
      reportError("trng.worker.derive", err);
    }
  }

  try {
    return await whitenedBytes(total);
  } catch (err) {
    reportError("trng.derive", err);
    throw new AppError("Could not generate secure randomness in this browser.", { cause: err });
  }
}

/** Returns `n` bytes of derived, AES-256-GCM whitened entropy. */
export async function trngBytes(n: number): Promise<Uint8Array> {
  return derive(n);
}

/**
 * Returns `count` independent chunks of `n` whitened bytes each, derived from a
 * single PBKDF2/AES-GCM pass. Bulk runs would otherwise pay 600k PBKDF2
 * iterations per set and lock up the tab.
 */
export async function trngBytesBatch(n: number, count: number): Promise<Uint8Array[]> {
  if (count <= 0) return [];
  const stream = await derive(n * count);
  if (stream.length < n * count) {
    throw new AppError("Entropy source returned too few bytes.");
  }
  const out: Uint8Array[] = [];
  for (let i = 0; i < count; i++) out.push(stream.slice(i * n, i * n + n));
  return out;
}

