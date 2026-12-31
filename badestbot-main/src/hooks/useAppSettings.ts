import { useEffect, useRef, useState } from "react";
import { DEFAULT_SETTINGS, getSettings, type AppSettings } from "@/lib/app-settings";
import { reportError } from "@/lib/errors";

/**
 * Reads app settings from localStorage after mount (SSR-safe) and exposes a ref
 * so callbacks can read the latest values without changing identity.
 */
export function useAppSettings() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      setSettings(getSettings());
    } catch (err) {
      reportError("settings.load", err);
    } finally {
      // Always unblock consumers, even if settings could not load.
      setLoaded(true);
    }
  }, []);

  const ref = useRef(settings);
  useEffect(() => {
    ref.current = settings;
  }, [settings]);

  return { settings, settingsRef: ref, loaded };
}
