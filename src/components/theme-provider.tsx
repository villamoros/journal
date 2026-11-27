"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useReaderState } from "@/modules/reader/use-reader-state";

export type ThemePreference = "light" | "dark" | "system";

type ThemeContextValue = {
  preference: ThemePreference;
  resolvedTheme: "light" | "dark";
  setPreference: (theme: ThemePreference) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = "villamoros-journal:theme:v1";

function resolveTheme(preference: ThemePreference) {
  if (preference !== "system") return preference;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("light");
  const { userId, state, update: updateReader } = useReaderState();
  const accountTheme = state.preferences.theme;

  const apply = useCallback((next: ThemePreference) => {
    const resolved = resolveTheme(next);
    document.documentElement.dataset.theme = resolved === "dark" ? "ink" : "paper";
    document.documentElement.style.colorScheme = resolved;
    setResolvedTheme(resolved);
  }, []);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const initial = stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
    queueMicrotask(() => {
      setPreferenceState(initial);
      apply(initial);
    });
  }, [apply]);

  useEffect(() => {
    if (!userId || !accountTheme) return;
    queueMicrotask(() => {
      try { window.localStorage.setItem(STORAGE_KEY, accountTheme); } catch { /* Cache can be unavailable. */ }
      setPreferenceState(accountTheme);
      apply(accountTheme);
    });
  }, [accountTheme, apply, userId]);

  useEffect(() => {
    if (preference !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => apply("system");
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [apply, preference]);

  const setPreference = useCallback((next: ThemePreference) => {
    try { window.localStorage.setItem(STORAGE_KEY, next); } catch { /* Cache can be unavailable. */ }
    setPreferenceState(next);
    apply(next);
    if (userId) void updateReader({ action: "theme", value: next });
  }, [apply, updateReader, userId]);

  const toggleTheme = useCallback(() => setPreference(resolvedTheme === "dark" ? "light" : "dark"), [resolvedTheme, setPreference]);
  const value = useMemo(() => ({ preference, resolvedTheme, setPreference, toggleTheme }), [preference, resolvedTheme, setPreference, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside ThemeProvider");
  return value;
}
