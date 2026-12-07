import { useSyncExternalStore } from 'react';
import { en, ky, ru } from './i18nStrings';
import langStore from './langStore';

export const LANGS = [
  { code: 'ky', label: 'Кыргызча', short: 'KG' },
  { code: 'ru', label: 'Русский', short: 'RU' },
  { code: 'en', label: 'English', short: 'EN' },
];

const dictionaries = { ky, ru, en };
const isLang = (value) => value === 'ky' || value === 'ru' || value === 'en';

function deviceLang() {
  const tags = [];
  try {
    const languages = typeof navigator === 'undefined' ? undefined : navigator.languages;
    if (Array.isArray(languages)) tags.push(...languages);
  } catch { tags.length = 0; }
  try { tags.push(Intl.DateTimeFormat().resolvedOptions().locale); } catch { tags.push('ru'); }
  for (const tag of tags) { const base = String(tag || '').toLowerCase().split(/[-_]/)[0]; if (isLang(base)) return base; }
  return 'ru';
}

let current = deviceLang();
let loading = null;
const listeners = new Set();

function applyToDocument() {
  if (typeof document === 'undefined' || !document.documentElement) return;
  document.documentElement.lang = current;
}

function notify() { applyToDocument(); listeners.forEach(listener => listener()); }

export function loadLang() {
  if (!loading) loading = langStore.get().then(saved => { if (isLang(saved) && saved !== current) { current = saved; notify(); } else applyToDocument(); }).catch(() => undefined);
  return loading;
}

export function getLang() { return current; }

export function setLang(lang) {
  if (lang === current) return;
  current = lang;
  void langStore.set(lang).catch(() => undefined);
  notify();
}

export function useLang() {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, getLang, getLang);
}

export function t(key, params) {
  let text = dictionaries[current][key] ?? ru[key];
  if (params) for (const [name, value] of Object.entries(params)) text = text.split('{' + name + '}').join(String(value));
  return text;
}

const isKey = (value) => typeof value === 'string' && value in ru;

export function codedError(code, message) {
  return Object.assign(new Error(message), { code });
}

export function errorText(problem, fallback) {
  const code = problem?.code;
  if (isKey(code)) return t(code);
  return problem instanceof Error && problem.message && problem.message !== 'connect-failed' ? problem.message : t(fallback);
}

const ACCOUNT_ERROR_ALIASES = { INVALID_PASSWORD: 'INVALID_LOGIN_CREDENTIALS', EMAIL_NOT_FOUND: 'INVALID_LOGIN_CREDENTIALS', OPERATION_NOT_ALLOWED: 'CONFIGURATION_NOT_FOUND', INVALID_REFRESH_TOKEN: 'TOKEN_EXPIRED', INVALID_ID_TOKEN: 'TOKEN_EXPIRED' };

export function accountErrorText(problem) {
  const raw = problem?.code;
  if (typeof raw !== 'string') return t('acc.genericError');
  if (isKey(raw)) return t(raw);
  const key = 'accErr.' + (ACCOUNT_ERROR_ALIASES[raw] || raw);
  return isKey(key) ? t(key) : t('acc.genericError');
}

const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
function kyIntl() {
  try { return Intl.DateTimeFormat.supportedLocalesOf(['ky']).length > 0; } catch { return false; }
}

export function formatDay(date) {
  if (current === 'ky' && !kyIntl()) return date.getFullYear() + '-ж., ' + date.getDate() + '-' + KY_MONTHS[date.getMonth()];
  try { return date.toLocaleDateString(current === 'ky' ? 'ky-KG' : current === 'en' ? 'en-GB' : 'ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }); }
  catch { return date.getDate() + '.' + String(date.getMonth() + 1).padStart(2, '0') + '.' + date.getFullYear(); }
}

export function formatClock(date) {
  return String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
}
