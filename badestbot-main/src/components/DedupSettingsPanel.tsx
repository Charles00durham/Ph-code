import { useCallback, useEffect, useState } from "react";
import {
  clearHistory,
  exportHistory,
  flushPending,
  getDedupMeta,
  getSavedStats,
  getStorageUsage,
  hydrateUsedIndex,
  rebuildUsedIndex,
  type DedupMeta,
} from "@/lib/dedup-index";
import {
  DEFAULT_SETTINGS,
  getSettings,
  resetSettings,
  saveSettings,
  type AppSettings,
} from "@/lib/app-settings";

type Snapshot = {
  meta: DedupMeta | null;
  hydratedCount: number;
  storage: ReturnType<typeof getStorageUsage>;
  saved: ReturnType<typeof getSavedStats>;
};

function formatChars(n: number) {
  if (n < 1024) return `${n} chars`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

const cardCls = "rounded-lg border border-border bg-background px-3 py-2.5";
const btnCls =
  "rounded-full border border-input bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent";
const fieldCls =
  "rounded-full border border-input bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-ring";

export function DedupSettingsPanel({ canManage = true }: { canManage?: boolean }) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [notice, setNotice] = useState<string | null>(null);

  const read = useCallback(() => {
    setSnap({
      meta: getDedupMeta(),
      hydratedCount: hydrateUsedIndex().size,
      storage: getStorageUsage(),
      saved: getSavedStats(),
    });
  }, []);

  useEffect(() => {
    setSettings(getSettings());
    read();
    const id = setInterval(read, 2000);
    return () => clearInterval(id);
  }, [read]);

  const update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    const next = { ...settings, [key]: value };
    setSettings(next);
    saveSettings(next);
    setNotice("Settings saved.");
  };

  const meta = snap?.meta ?? null;

  const stats: { label: string; value: string }[] = [
    { label: "Index version", value: meta ? String(meta.version) : "—" },
    { label: "Hydrated count", value: snap ? snap.hydratedCount.toLocaleString() : "—" },
    { label: "History size", value: meta ? formatChars(meta.historyLength) : "—" },
    { label: "Last flush", value: meta ? new Date(meta.updatedAt).toLocaleString() : "never" },
    { label: "Saved sets", value: snap ? snap.saved.count.toLocaleString() : "—" },
    { label: "Favorites", value: snap ? snap.saved.favorites.toLocaleString() : "—" },
    { label: "Saved storage", value: snap ? formatChars(snap.storage.saved) : "—" },
    { label: "Total local storage", value: snap ? formatChars(snap.storage.total) : "—" },
  ];

  return (
    <section className="mt-4 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-card-foreground">Settings</h2>
        {canManage && (
          <button
            onClick={() => {
              flushPending();
              read();
              setNotice("Buffered history flushed.");
            }}
            className={btnCls}
          >
            Flush now
          </button>
        )}
      </div>

      <p className="mt-4 text-xs font-medium text-muted-foreground">Dedup index &amp; storage</p>
      <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {stats.map((r) => (
          <div key={r.label} className={cardCls}>
            <dt className="text-xs text-muted-foreground">{r.label}</dt>
            <dd className="mt-0.5 truncate text-sm font-medium tabular-nums text-foreground">
              {r.value}
            </dd>
          </div>
        ))}
      </dl>

      {canManage && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={() => {
              rebuildUsedIndex();
              read();
              setNotice("Index rebuilt from storage.");
            }}
            className={btnCls}
          >
            Rebuild index
          </button>
          <button
            onClick={() => {
              const blob = new Blob([exportHistory()], { type: "text/plain" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "generation-history.txt";
              a.click();
              URL.revokeObjectURL(url);
            }}
            className={btnCls}
          >
            Export history
          </button>
          <button
            onClick={() => {
              if (!window.confirm("Clear the whole generation history? Saved sets are kept."))
                return;
              clearHistory();
              read();
              setNotice("Generation history cleared.");
            }}
            className="rounded-full border border-input bg-background px-3 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-accent"
          >
            Clear history
          </button>
        </div>
      )}

      <p className="mt-6 text-xs font-medium text-muted-foreground">Generator defaults</p>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className={`${cardCls} flex items-center justify-between gap-3`}>
          <span className="text-xs text-muted-foreground">Default word count</span>
          <select
            disabled={!canManage}
            value={settings.defaultWordCount}
            onChange={(e) => update("defaultWordCount", Number(e.target.value) as 12 | 24)}
            className={fieldCls}
          >
            <option value={12}>12 words</option>
            <option value={24}>24 words</option>
          </select>
        </label>

        <label className={`${cardCls} flex items-center justify-between gap-3`}>
          <span className="text-xs text-muted-foreground">Saved sets per page</span>
          <input
            type="number"
            min={1}
            max={50}
            disabled={!canManage}
            value={settings.savedPerPage}
            onChange={(e) =>
              update("savedPerPage", Math.min(50, Math.max(1, Number(e.target.value) || 1)))
            }
            className={`${fieldCls} w-20 text-right tabular-nums`}
          />
        </label>

        <label className={`${cardCls} flex items-center justify-between gap-3`}>
          <span className="text-xs text-muted-foreground">Default bulk count</span>
          <input
            type="number"
            min={1}
            max={1000}
            disabled={!canManage}
            value={settings.defaultBulkCount}
            onChange={(e) =>
              update("defaultBulkCount", Math.min(1000, Math.max(1, Number(e.target.value) || 1)))
            }
            className={`${fieldCls} w-24 text-right tabular-nums`}
          />
        </label>

        <label className={`${cardCls} flex items-center justify-between gap-3`}>
          <span className="text-xs text-muted-foreground">Default theme</span>
          <select
            disabled={!canManage}
            value={settings.defaultTheme}
            onChange={(e) => update("defaultTheme", e.target.value as AppSettings["defaultTheme"])}
            className={fieldCls}
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
      </div>

      <p className="mt-6 text-xs font-medium text-muted-foreground">Behaviour</p>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {(
          [
            ["autoCopyOnGenerate", "Copy phrase after generating"],
            ["confirmDelete", "Confirm before deleting a saved set"],
            ["favoritesFirst", "Sort favorites to the top of the saved list"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className={`${cardCls} flex items-center justify-between gap-3`}>
            <span className="text-xs text-muted-foreground">{label}</span>
            <input
              type="checkbox"
              disabled={!canManage}
              checked={settings[key]}
              onChange={(e) => update(key, e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
          </label>
        ))}
      </div>

      {canManage && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <button
            onClick={() => {
              resetSettings();
              setSettings(DEFAULT_SETTINGS);
              setNotice("Settings reset to defaults.");
            }}
            className={btnCls}
          >
            Reset to defaults
          </button>
          {notice && <p className="text-xs text-muted-foreground">{notice}</p>}
        </div>
      )}
    </section>
  );
}
