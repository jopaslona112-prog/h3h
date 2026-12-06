/** Shared side-effect-free RU / EN language detection and storage helpers for H3H Universe & mini-games. */

export const LANG_STORAGE_KEY = 'h3h.lang.v1';
export const SUPPORTED_LANGUAGES = ['ru', 'en'];

export function normalizeLanguage(tag) {
  if (typeof tag !== 'string') return null;
  const cleaned = tag.trim().toLowerCase();
  if (!cleaned) return null;
  const primary = cleaned.split(/[-_]/)[0];
  if (primary === 'ru') return 'ru';
  if (primary === 'en') return 'en';
  return null;
}

export function detectSystemLanguage({
  queryLang = null,
  savedLang = null,
  navigatorLanguages = null,
  navigatorLanguage = null,
} = {}) {
  const fromQuery = normalizeLanguage(queryLang);
  if (fromQuery) return fromQuery;

  const fromSaved = normalizeLanguage(savedLang);
  if (fromSaved) return fromSaved;

  const candidates = [];
  if (Array.isArray(navigatorLanguages)) {
    for (const item of navigatorLanguages) {
      if (typeof item === 'string' && item.trim()) candidates.push(item);
    }
  }
  if (typeof navigatorLanguage === 'string' && navigatorLanguage.trim()) {
    candidates.push(navigatorLanguage);
  }

  for (const tag of candidates) {
    const matched = normalizeLanguage(tag);
    if (matched) return matched;
  }

  // Non-Russian international browser locales (e.g. de-DE, fr-FR, ja-JP) default to English.
  if (candidates.length > 0) return 'en';
  return 'ru';
}

export function readQueryLanguage(search = typeof window !== 'undefined' ? window.location.search : '') {
  if (!search) return null;
  try {
    return new URLSearchParams(search).get('lang');
  } catch {
    return null;
  }
}

export function readStoredLanguage() {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(LANG_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveStoredLanguage(lang) {
  const safe = normalizeLanguage(lang) || 'ru';
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, safe);
    } catch {}
  }
  return safe;
}

export function resolveBrowserLanguage() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'ru';
  return detectSystemLanguage({
    queryLang: readQueryLanguage(),
    savedLang: readStoredLanguage(),
    navigatorLanguages: Array.isArray(navigator.languages) ? navigator.languages : null,
    navigatorLanguage: navigator.language || null,
  });
}
