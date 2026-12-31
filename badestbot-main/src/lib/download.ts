import { AppError, reportError } from "@/lib/errors";

/** Trigger a client-side download of a plain-text file. */
export function downloadText(filename: string, body: string) {
  if (typeof document === "undefined") throw new AppError("Downloads are unavailable here.");
  let url: string | null = null;
  try {
    const blob = new Blob([body], { type: "text/plain" });
    url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
  } catch (err) {
    reportError("download.text", err);
    throw new AppError("Could not start the download.", { cause: err });
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}

/** `prefix-<iso date>.txt`, the naming used for every Badbot export. */
export function datedFilename(prefix: string) {
  return `${prefix}-${new Date().toISOString().slice(0, 10)}.txt`;
}
