"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useReaderState } from "@/modules/reader/use-reader-state";
import { THEME_STORAGE_KEY as STORAGE_KEY } from "@/modules/privacy/contracts";
import { useFunctionalStorage } from "./privacy-provider";

export type ThemePreference = "light" | "dark" | "system";

type ThemeContextValue = {
  preference: ThemePreference;
  resolvedTheme: "light" | "dark";
  setPreference: (theme: ThemePreference) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveTheme(preference: ThemePreference) {
  if (preference !== "system") return preference;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("light");
  const visitPreference = useRef<ThemePreference | null>(null);
  const functionalStorage = useFunctionalStorage();
  const path = usePathname();
  const studio = path === "/admin" || path.startsWith("/admin/");
  const { userId, state, update: updateReader } = useReaderState(!studio);
  const accountTheme = state.preferences.theme;

  const apply = useCallback((next: ThemePreference) => {
    const resolved = resolveTheme(next);
    document.documentElement.dataset.theme = resolved === "dark" ? "ink" : "paper";
    document.documentElement.style.colorScheme = resolved;
    setResolvedTheme(resolved);
  }, []);

  useEffect(() => {
    if (functionalStorage === undefined) {
      queueMicrotask(() => setResolvedTheme(document.documentElement.dataset.theme === "ink" ? "dark" : "light"));
      return;
    }
    let stored: string | null = null;
    try {
      if (functionalStorage) {
        stored = visitPreference.current ?? window.localStorage.getItem(STORAGE_KEY);
        if (visitPreference.current) window.localStorage.setItem(STORAGE_KEY, visitPreference.current);
      }
      else if (functionalStorage === false) window.localStorage.removeItem(STORAGE_KEY);
    } catch { /* Browser storage may be unavailable. */ }
    queueMicrotask(() => {
      const initial = visitPreference.current ?? (stored === "light" || stored === "dark" || stored === "system" ? stored : "system");
      setPreferenceState(initial);
      apply(initial);
    });
  }, [apply, functionalStorage]);

  useEffect(() => {
    if (!userId || !accountTheme) return;
    queueMicrotask(() => {
      if (functionalStorage) {
        try { window.localStorage.setItem(STORAGE_KEY, accountTheme); } catch { /* Cache can be unavailable. */ }
      }
      setPreferenceState(accountTheme);
      apply(accountTheme);
    });
  }, [accountTheme, apply, functionalStorage, userId]);

  useEffect(() => {
    if (preference !== "system" || functionalStorage === undefined) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => apply("system");
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [apply, functionalStorage, preference]);

  const setPreference = useCallback((next: ThemePreference) => {
    visitPreference.current = next;
    if (functionalStorage) {
      try { window.localStorage.setItem(STORAGE_KEY, next); } catch { /* Cache can be unavailable. */ }
    }
    setPreferenceState(next);
    apply(next);
    if (!studio && userId) void updateReader({ action: "theme", value: next });
  }, [apply, functionalStorage, studio, updateReader, userId]);

  const toggleTheme = useCallback(() => setPreference(document.documentElement.dataset.theme === "ink" ? "light" : "dark"), [setPreference]);
  const value = useMemo(() => ({ preference, resolvedTheme, setPreference, toggleTheme }), [preference, resolvedTheme, setPreference, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside ThemeProvider");
  return value;
}
