import { useAppStore } from '@/store/app-store';

import { STRINGS, type Strings, type UiLang } from './strings';

export { UI_LANGS, type Strings, type UiLang } from './strings';

/** Current UI strings; re-renders when the language changes. */
export function useT(): Strings {
  const lang = useAppStore((s) => s.uiLang);
  return STRINGS[lang];
}

export function stringsFor(lang: UiLang): Strings {
  return STRINGS[lang];
}

/** Product display name in the UI language (falls back to the English name). */
export function useProductName() {
  const lang = useAppStore((s) => s.uiLang);
  return (p: { name: string; name_hi?: string | null }) => (lang === 'hi' && p.name_hi ? p.name_hi : p.name);
}

export function greetingFor(t: Strings, date = new Date()) {
  const h = date.getHours();
  return h < 12 ? t.greet.morning : h < 17 ? t.greet.afternoon : t.greet.evening;
}

export function timeAgoFor(t: Strings, ts: number, now = Date.now()) {
  const m = Math.floor((now - ts) / 60_000);
  if (m < 1) return t.time.now;
  if (m < 60) return t.time.min(m);
  const h = Math.floor(m / 60);
  if (h < 24) return t.time.hr(h);
  const d = Math.floor(h / 24);
  return d === 1 ? t.time.yesterday : t.time.days(d);
}
