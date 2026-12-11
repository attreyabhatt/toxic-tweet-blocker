/* Service worker: the single writer for blocked-post history and stats,
 * and keeper of the toolbar badge. */
importScripts('shared.js');

const { mergeSettings, normalizeStats, emptyStats, compactNumber, MAX_HISTORY } = self.TTB;

chrome.runtime.onInstalled.addListener(async () => {
  const data = await chrome.storage.local.get(['settings', 'stats', 'blocked']);
  await chrome.storage.local.set({
    settings: mergeSettings(data.settings),
    stats: normalizeStats(data.stats),
    blocked: Array.isArray(data.blocked) ? data.blocked : []
  });
  chrome.action.setBadgeBackgroundColor({ color: '#0d9488' });
  refreshBadge();
});

chrome.runtime.onStartup.addListener(refreshBadge);

// Serialise writes so concurrent tabs never clobber each other.
let queue = Promise.resolve();

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.type !== 'TTB_BLOCKED' || !msg.post) return false;
  queue = queue.then(() => recordBlocked(msg.post)).catch((e) => console.warn('[TTB]', e));
  sendResponse({ ok: true });
  return false;
});

async function recordBlocked(post) {
  const data = await chrome.storage.local.get(['settings', 'stats', 'blocked']);
  const settings = mergeSettings(data.settings);
  const stats = normalizeStats(data.stats);
  let blocked = Array.isArray(data.blocked) ? data.blocked : [];

  if (blocked.some((p) => p.id === post.id)) return; // already counted

  stats.total += 1;
  stats.today += 1;
  const cat = post.category || 'negativity';
  stats.byCategory[cat] = (stats.byCategory[cat] || 0) + 1;

  if (settings.keepHistory) {
    blocked.unshift(post);
    if (blocked.length > MAX_HISTORY) blocked = blocked.slice(0, MAX_HISTORY);
  } else {
    // Keep a text-free stub so the post is still de-duplicated.
    blocked.unshift({ id: post.id, ts: post.ts, category: cat, stub: true });
    if (blocked.length > MAX_HISTORY) blocked = blocked.slice(0, MAX_HISTORY);
  }

  await chrome.storage.local.set({ stats, blocked });
}

async function refreshBadge() {
  const { stats, settings } = await chrome.storage.local.get(['stats', 'settings']);
  const s = normalizeStats(stats || emptyStats());
  const enabled = mergeSettings(settings).enabled;
  chrome.action.setBadgeBackgroundColor({ color: enabled ? '#0d9488' : '#9ca3af' });
  chrome.action.setBadgeText({ text: !enabled ? 'off' : s.today > 0 ? compactNumber(s.today) : '' });
  chrome.action.setTitle({
    title: enabled
      ? `Toxic Tweet Blocker: ${s.today} blocked today · ${s.total} all time`
      : 'Toxic Tweet Blocker (paused)'
  });
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes.stats || changes.settings)) refreshBadge();
});

// Roll the "today" counter over at midnight even if nothing new is blocked.
chrome.alarms.create('ttb-midnight', { periodInMinutes: 30 });
chrome.alarms.onAlarm.addListener(refreshBadge);
