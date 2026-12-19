"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { formatNumber, translate, type TranslateVars, type UiKey } from "./index";
import { DEFAULT_LOCALE, isLocale, LANGUAGE_STORAGE_KEY, type Locale } from "./types";

type I18nContextValue = {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: UiKey, vars?: TranslateVars) => string;
  formatNumber: (value: number) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

function readStoredLocale(): Locale {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isLocale(stored) ? stored : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);

  useEffect(() => {
    const stored = readStoredLocale();
    if (stored !== locale) setLocaleState(stored);
    // Only read persisted choice once on mount; later switches are user-driven.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const title = translate(locale, "meta.title");
    const description = translate(locale, "meta.description");
    const apply = () => {
      if (document.documentElement.lang !== locale) document.documentElement.lang = locale;
      if (document.title !== title) document.title = title;
      const meta = document.querySelector('meta[name="description"]');
      if (meta && meta.getAttribute("content") !== description) meta.setAttribute("content", description);
    };
    apply();
    // Next.js metadata reconciliation can reset <title> / <meta> after hydration.
    // Re-apply the localized values whenever the head changes so a reload keeps them too.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["content"] });
    return () => observer.disconnect();
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // Storage may be unavailable (private mode); the switch still works for this session.
    }
  }, []);

  const t = useCallback((key: UiKey, vars?: TranslateVars) => translate(locale, key, vars), [locale]);
  const formatNumberForLocale = useCallback((value: number) => formatNumber(value, locale), [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({ locale, setLocale, t, formatNumber: formatNumberForLocale }),
    [locale, setLocale, t, formatNumberForLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used inside I18nProvider");
  return context;
}

export type { Locale, UiKey };