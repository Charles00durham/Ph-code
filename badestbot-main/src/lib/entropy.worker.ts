/// <reference lib="webworker" />
// Runs the PBKDF2 + AES-GCM entropy pipeline off the main thread so the UI
// stays interactive while 600k iterations are derived.
import { whitenedBytes } from "./whiten";

type Req = { id: number; total: number };

self.addEventListener("message", (event: MessageEvent<Req>) => {
  const { id, total } = event.data;
  void whitenedBytes(total)
    .then((bytes) => {
      const buffer = bytes.buffer as ArrayBuffer;
      (self as unknown as Worker).postMessage({ id, buffer }, [buffer]);
    })
    .catch((err: unknown) => {
      (self as unknown as Worker).postMessage({
        id,
        error: err instanceof Error ? err.message : "Entropy generation failed.",
      });
    });
});
