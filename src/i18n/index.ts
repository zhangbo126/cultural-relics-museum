import { createI18n } from 'vue-i18n';
import zhCN from './locales/zh-CN';
import enUS from './locales/en-US';
import type { AppLocale } from './types';

export type { AppLocale } from './types';

export const LOCALE_STORAGE_KEY = 'museum-locale';

export function isAppLocale(value: unknown): value is AppLocale {
  return value === 'zh-CN' || value === 'en-US';
}

export function getStoredLocale(): AppLocale {
  if (typeof localStorage === 'undefined') return 'zh-CN';
  const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
  return isAppLocale(saved) ? saved : 'zh-CN';
}

export function applyDocumentLang(locale: AppLocale): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale === 'zh-CN' ? 'zh-CN' : 'en';
}

const i18n = createI18n({
  legacy: false,
  locale: getStoredLocale(),
  fallbackLocale: 'zh-CN',
  messages: {
    'zh-CN': zhCN,
    'en-US': enUS,
  },
});

applyDocumentLang(getStoredLocale());

export function setAppLocale(locale: AppLocale): void {
  i18n.global.locale.value = locale;
  localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  applyDocumentLang(locale);
}

export function getAppLocale(): AppLocale {
  return i18n.global.locale.value as AppLocale;
}

export default i18n;
