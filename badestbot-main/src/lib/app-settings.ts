// App-wide preferences, persisted in localStorage and editable from the admin
// panel. Reads are safe during SSR (they return defaults).

export const APP_SETTINGS_KEY = "app-settings";

export type ThemePref = "light" | "dark" | "system";

export type AppSettings = {
  /** Default word count for new sessions. */
  defaultWordCount: 12 | 24;
  /** Saved sets shown per page. */
  savedPerPage: number;
  /** Default bulk generation count. */
  defaultBulkCount: number;
  /** Default theme applied when a visitor has no explicit choice. */
  defaultTheme: ThemePref;
  /** Copy a phrase to the clipboard right after generating it. */
  autoCopyOnGenerate: boolean;
  /** Ask for confirmation before deleting a saved set. */
  confirmDelete: boolean;
  /** Show only favorites in the saved list by default. */
  favoritesFirst: boolean;
};

export const DEFAULT_SETTINGS: AppSettings = {
  defaultWordCount: 12,
  savedPerPage: 5,
  defaultBulkCount: 10,
  defaultTheme: "system",
  autoCopyOnGenerate: false,
  confirmDelete: true,
  favoritesFirst: true,
};

export function getSettings(): AppSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(APP_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(next: AppSettings) {
  try {
    localStorage.setItem(APP_SETTINGS_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export function resetSettings() {
  try {
    localStorage.removeItem(APP_SETTINGS_KEY);
  } catch {
    /* ignore */
  }
}
