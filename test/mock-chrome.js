// Minimal chrome.* mock backed by localStorage so pages can be previewed outside Chrome extensions.
(function () {
  const KEY = 'mockChromeStore';
  const listeners = [];
  const read = () => JSON.parse(localStorage.getItem(KEY) || '{}');
  const write = (o) => localStorage.setItem(KEY, JSON.stringify(o));
  const get = (keys, cb) => {
    const all = read();
    const ks = keys == null ? Object.keys(all) : Array.isArray(keys) ? keys : [keys];
    const out = {};
    ks.forEach((k) => { if (k in all) out[k] = all[k]; });
    if (cb) setTimeout(() => cb(out));
    return Promise.resolve(out);
  };
  const set = (obj, cb) => {
    const all = read();
    const changes = {};
    for (const k in obj) { changes[k] = { oldValue: all[k], newValue: obj[k] }; all[k] = obj[k]; }
    write(all);
    setTimeout(() => listeners.forEach((l) => l(changes, 'local')));
    if (cb) setTimeout(cb);
    return Promise.resolve();
  };
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    const o = JSON.parse(e.oldValue || '{}'), n = JSON.parse(e.newValue || '{}');
    const changes = {};
    for (const k of new Set([...Object.keys(o), ...Object.keys(n)])) if (JSON.stringify(o[k]) !== JSON.stringify(n[k])) changes[k] = { oldValue: o[k], newValue: n[k] };
    listeners.forEach((l) => l(changes, 'local'));
  });
  window.__sent = [];
  window.chrome = {
    storage: { local: { get, set }, onChanged: { addListener: (f) => listeners.push(f) } },
    runtime: {
      id: 'mock',
      lastError: undefined,
      getURL: (p) => p,
      sendMessage: async (msg, cb) => {
        window.__sent.push(msg);
        // Same logic as background.js recordBlocked
        const d = read();
        const stats = TTB.normalizeStats(d.stats);
        let blocked = d.blocked || [];
        if (!blocked.some((p) => p.id === msg.post.id)) {
          stats.total++; stats.today++;
          stats.byCategory[msg.post.category] = (stats.byCategory[msg.post.category] || 0) + 1;
          blocked.unshift(msg.post);
          await set({ stats, blocked });
        }
        cb && cb({ ok: true });
      }
    },
    tabs: { create: ({ url }) => window.open(url) }
  };
})();
