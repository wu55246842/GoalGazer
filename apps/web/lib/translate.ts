export type Dictionary = Readonly<Record<string, string>>;
export const languages = {
  en: "English",
  zh: "简体中文",
  ja: "日本語",
  ko: "한국어",
  de: "Deutsch",
  fr: "Français",
} as const;
export type Locale = keyof typeof languages;
export const languageTag = (locale: Locale) => (locale === "zh" ? "zh-CN" : locale);
export const isLocale = (value: unknown): value is Locale =>
  typeof value === "string" && Object.hasOwn(languages, value);

// Static labels are exact matches. Composite telemetry and event logs are made
// of known labels interspersed with scores, IDs and other variable values.
export function translator(messages: Dictionary) {
  const words = new Map<string, string[]>();
  for (const key of Object.keys(messages)) {
    const bucket = words.get(key[0]) ?? [];
    bucket.push(key);
    words.set(key[0], bucket);
  }
  for (const bucket of words.values()) bucket.sort((a, b) => b.length - a.length);
  return function t<T>(value: T): T {
    if (typeof value !== "string" || !words.size || !/\p{Script=Han}/u.test(value)) return value;
    const exact = messages[value.trim()];
    if (exact !== undefined) return value.replace(value.trim(), () => exact) as T;
    let out = "",
      i = 0;
    while (i < value.length) {
      const key = words.get(value[i])?.find((k) => value.startsWith(k, i));
      if (!key) {
        out += value[i++];
        continue;
      }
      if (out && /[\p{L}\d)]$/u.test(out)) out += " ";
      out += messages[key];
      i += key.length;
      if (!out.endsWith("#") && /[\p{L}\d]/u.test(value[i] ?? "")) out += " ";
    }
    return out
      .replaceAll("（", " (")
      .replaceAll("）", ")")
      .replaceAll("，", ", ")
      .replaceAll("：", ": ")
      .replaceAll("。", ". ") as T;
  };
}
