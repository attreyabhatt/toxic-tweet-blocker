/* Shared constants and storage helpers.
 * Loaded by the content script, background worker, popup and dashboard. */
(function (root) {
  'use strict';

  const CATEGORIES = {
    hate: { label: 'Hate & racism', color: '#e5484d' },
    harassment: { label: 'Harassment & threats', color: '#f76b15' },
    ragebait: { label: 'Rage bait', color: '#d6a000' },
    negativity: { label: 'Negativity', color: '#8e7cc3' },
    profanity: { label: 'Profanity', color: '#6e7b8b' },
    custom: { label: 'Your keywords', color: '#0d9488' }
  };

  const DEFAULT_SETTINGS = {
    enabled: true,
    // relaxed = only clear hate/threats, balanced = default, strict = aggressive
    sensitivity: 'balanced',
    // placeholder = collapsed bar with "Show", blur = blurred until clicked, remove = gone
    displayMode: 'placeholder',
    categories: {
      hate: true,
      harassment: true,
      ragebait: true,
      negativity: true,
      profanity: true
    },
    customBlockWords: [],
    customAllowWords: [],
    allowedAccounts: [],
    keepHistory: true
  };

  const MAX_HISTORY = 1000;

  function todayKey(d) {
    const date = d || new Date();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${m}-${day}`;
  }

  function emptyStats() {
    return { total: 0, today: 0, day: todayKey(), byCategory: {} };
  }

  function mergeSettings(saved) {
    const s = Object.assign({}, DEFAULT_SETTINGS, saved || {});
    s.categories = Object.assign({}, DEFAULT_SETTINGS.categories, (saved && saved.categories) || {});
    ['customBlockWords', 'customAllowWords', 'allowedAccounts'].forEach((k) => {
      if (!Array.isArray(s[k])) s[k] = [];
    });
    return s;
  }

  /** Stats with "today" rolled over if the date changed. */
  function normalizeStats(stats) {
    const s = Object.assign(emptyStats(), stats || {});
    s.byCategory = Object.assign({}, s.byCategory);
    if (s.day !== todayKey()) {
      s.day = todayKey();
      s.today = 0;
    }
    return s;
  }

  function compactNumber(n) {
    if (n < 1000) return String(n);
    if (n < 10000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    if (n < 1000000) return Math.round(n / 1000) + 'k';
    return (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  }

  function normalizeHandle(h) {
    return String(h || '').trim().replace(/^@/, '').toLowerCase();
  }

  const api = {
    CATEGORIES,
    DEFAULT_SETTINGS,
    MAX_HISTORY,
    todayKey,
    emptyStats,
    mergeSettings,
    normalizeStats,
    compactNumber,
    normalizeHandle
  };

  root.TTB = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
