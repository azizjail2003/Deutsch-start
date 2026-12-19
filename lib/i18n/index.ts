import { en, type UiDictionary } from "./locales/en";
import { zhCN } from "./locales/zh-CN";
import { DEFAULT_LOCALE, type Locale } from "./types";

type Paths<T> = T extends string
  ? never
  : {
      [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}`;
    }[keyof T & string];

export type UiKey = Paths<UiDictionary>;

export type TranslateVars = Record<string, string | number>;

const dictionaries: Record<Locale, UiDictionary> = {
  en,
  "zh-CN": zhCN,
};

const warnedKeys = new Set<string>();

function readPath(dictionary: UiDictionary, key: string): string | undefined {
  let current: unknown = dictionary;
  for (const part of key.split(".")) {
    if (typeof current !== "object" || current === null || !(part in current)) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === "string" ? current : undefined;
}

export function translate(locale: Locale, key: UiKey, vars?: TranslateVars): string {
  const template = readPath(dictionaries[locale], key);
  if (template === undefined) {
    const fallback = readPath(dictionaries.en, key);
    if (fallback === undefined) {
      if (process.env.NODE_ENV !== "production" && !warnedKeys.has(`missing:${key}`)) {
        warnedKeys.add(`missing:${key}`);
        console.warn(`[i18n] Missing UI translation key "${key}".`);
      }
      return key.split(".").pop() ?? key;
    }
    if (process.env.NODE_ENV !== "production" && locale !== DEFAULT_LOCALE && !warnedKeys.has(`fallback:${locale}:${key}`)) {
      warnedKeys.add(`fallback:${locale}:${key}`);
      console.warn(`[i18n] Missing UI translation "${key}" for "${locale}" — showing English fallback.`);
    }
    return interpolate(fallback, vars);
  }
  return interpolate(template, vars);
}

function interpolate(template: string, vars?: TranslateVars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name];
    return value === undefined ? match : String(value);
  });
}

export function formatNumber(value: number, locale: Locale): string {
  return value.toLocaleString(locale === "zh-CN" ? "zh-CN" : "en-US");
}

export function getDictionary(locale: Locale): UiDictionary {
  return dictionaries[locale];
}

export { en, zhCN };
export type { UiDictionary };