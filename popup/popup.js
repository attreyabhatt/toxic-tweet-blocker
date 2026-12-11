(function () {
  'use strict';

  const { CATEGORIES, mergeSettings, normalizeStats, compactNumber } = globalThis.TTB;
  const $ = (id) => document.getElementById(id);

  const SENS_HINTS = {
    relaxed: 'Only clear hate speech, slurs and threats.',
    balanced: 'Hate, harassment, rage bait and very negative posts.',
    strict: 'Also hides mild insults, snark and engagement bait.'
  };

  let settings = mergeSettings();

  function timeAgo(ts) {
    const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
    if (s < 60) return s + 's';
    const m = Math.round(s / 60);
    if (m < 60) return m + 'm';
    const h = Math.round(m / 60);
    if (h < 24) return h + 'h';
    return Math.round(h / 24) + 'd';
  }

  function renderSettings() {
    $('enabled').checked = settings.enabled;
    $('status').textContent = settings.enabled ? 'Protecting your X feed' : 'Paused — posts are not filtered';
    $('status').classList.toggle('off', !settings.enabled);
    for (const group of ['sensitivity', 'displayMode']) {
      $(group).querySelectorAll('button').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.value === settings[group]));
      });
    }
    $('sensHint').textContent = SENS_HINTS[settings.sensitivity] || '';
  }

  function renderStats(stats) {
    const s = normalizeStats(stats);
    $('today').textContent = compactNumber(s.today);
    $('total').textContent = compactNumber(s.total);

    const entries = Object.entries(s.byCategory).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
    const sum = entries.reduce((acc, [, n]) => acc + n, 0);
    const bar = $('bar');
    const legend = $('legend');
    bar.replaceChildren();
    legend.replaceChildren();
    for (const [cat, n] of entries) {
      const meta = CATEGORIES[cat] || { label: cat, color: '#999' };
      const seg = document.createElement('span');
      seg.style.flex = String(n / sum);
      seg.style.background = meta.color;
      bar.appendChild(seg);

      const li = document.createElement('li');
      li.innerHTML = '<i></i><span></span> <b class="num"></b>';
      li.querySelector('i').style.background = meta.color;
      li.querySelector('span').textContent = meta.label;
      li.querySelector('b').textContent = compactNumber(n);
      legend.appendChild(li);
    }
    bar.hidden = legend.hidden = entries.length === 0;
  }

  function renderRecent(blocked) {
    const list = $('recent');
    list.replaceChildren();
    const items = (blocked || []).filter((p) => !p.stub).slice(0, 3);
    $('recentEmpty').hidden = items.length > 0;
    for (const p of items) {
      const meta = CATEGORIES[p.category] || { label: 'Toxic', color: '#999' };
      const li = document.createElement('li');
      li.innerHTML =
        '<div class="meta"><span class="chip"><i></i><span></span></span><span class="who"></span><span class="when"></span></div>' +
        '<div class="text" title="Hover to read"></div>';
      li.querySelector('.chip i').style.background = meta.color;
      li.querySelector('.chip span').textContent = meta.label;
      li.querySelector('.who').textContent = p.handle ? '@' + p.handle : p.name || '';
      li.querySelector('.when').textContent = timeAgo(p.ts);
      const text = li.querySelector('.text');
      text.textContent = p.text;
      text.addEventListener('click', () => text.classList.toggle('shown'));
      list.appendChild(li);
    }
  }

  function save(patch) {
    settings = Object.assign({}, settings, patch);
    renderSettings();
    chrome.storage.local.set({ settings });
  }

  $('enabled').addEventListener('change', (e) => save({ enabled: e.target.checked }));
  for (const group of ['sensitivity', 'displayMode']) {
    $(group).addEventListener('click', (e) => {
      const b = e.target.closest('button[data-value]');
      if (b) save({ [group]: b.dataset.value });
    });
  }

  function openDashboard(hash) {
    chrome.tabs.create({ url: chrome.runtime.getURL('dashboard/dashboard.html#' + hash) });
    window.close();
  }
  $('openBlocked').addEventListener('click', () => openDashboard('blocked'));
  $('openSettings').addEventListener('click', () => openDashboard('settings'));

  chrome.storage.local.get(['settings', 'stats', 'blocked'], (data) => {
    settings = mergeSettings(data.settings);
    renderSettings();
    renderStats(data.stats);
    renderRecent(data.blocked);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.stats) renderStats(changes.stats.newValue);
    if (changes.blocked) renderRecent(changes.blocked.newValue);
  });
})();
