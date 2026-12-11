(function () {
  'use strict';

  const { CATEGORIES, mergeSettings, normalizeStats, emptyStats, compactNumber, normalizeHandle } = globalThis.TTB;
  const { classify, THRESHOLDS } = globalThis.TTBClassifier;
  const $ = (id) => document.getElementById(id);

  const PAGE = 50;
  const SENS_DESC = {
    relaxed: 'Relaxed: only clear hate speech, slurs, dehumanizing language and threats.',
    balanced: 'Balanced: hate, harassment, rage bait and strongly negative posts. Recommended.',
    strict: 'Strict: also hides mild insults, snark, profanity-heavy posts and engagement bait.'
  };
  const CAT_DESC = {
    hate: 'Racist, ethnic, homophobic and transphobic slurs, dehumanizing language, hate-group codes.',
    harassment: 'Insults, threats, “kys”, pile-ons and hostile replies aimed at someone.',
    ragebait: 'Outrage farming: “they don’t want you to know”, us-vs-them takes, ALL-CAPS shouting.',
    negativity: 'Posts loaded with doom, contempt and complaining.',
    profanity: 'Swearing. On its own this rarely hides a post; it adds to other signals.'
  };

  let settings = mergeSettings();
  let stats = emptyStats();
  let blocked = [];
  let shown = PAGE;

  // ------------------------------------------------------------------ tabs

  function currentTab() {
    const t = location.hash.replace('#', '');
    return ['blocked', 'settings', 'test'].includes(t) ? t : 'blocked';
  }

  function showTab() {
    const tab = currentTab();
    document.querySelectorAll('.tab').forEach((s) => (s.hidden = s.id !== 'tab-' + tab));
    document.querySelectorAll('.tabs a').forEach((a) => a.setAttribute('aria-selected', String(a.dataset.tab === tab)));
    document.title = { blocked: 'Blocked posts', settings: 'Settings', test: 'Test the filter' }[tab] + ' · Toxic Tweet Blocker';
    if (tab === 'test') runTest();
  }
  window.addEventListener('hashchange', showTab);

  // --------------------------------------------------------------- helpers

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function fmtTime(ts) {
    const d = new Date(ts);
    const diff = (Date.now() - ts) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) return Math.round(diff / 60) + 'm ago';
    if (diff < 86400) return Math.round(diff / 3600) + 'h ago';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  }

  function saveSettings(patch) {
    settings = Object.assign({}, settings, patch);
    renderSettings();
    return chrome.storage.local.set({ settings });
  }

  // -------------------------------------------------------------- blocked

  function renderStats() {
    const s = normalizeStats(stats);
    $('sToday').textContent = compactNumber(s.today);
    $('sTotal').textContent = compactNumber(s.total);
    const real = blocked.filter((p) => !p.stub);
    $('sReplies').textContent = compactNumber(real.filter((p) => p.kind === 'reply').length);
    $('sPosts').textContent = compactNumber(real.filter((p) => p.kind !== 'reply').length);

    const bars = $('catBars');
    bars.replaceChildren();
    const entries = Object.entries(s.byCategory).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
    if (!entries.length) {
      bars.appendChild(el('div', 'none', 'Nothing blocked yet.'));
      return;
    }
    const max = entries[0][1];
    for (const [cat, n] of entries) {
      const meta = CATEGORIES[cat] || { label: cat, color: '#999' };
      const row = el('div', 'bar-row');
      const label = el('div');
      const dot = el('span', 'cat-dot');
      dot.style.background = meta.color;
      label.append(dot, meta.label);
      const track = el('div', 'bar-track');
      const fill = el('div', 'bar-fill');
      fill.style.width = (n / max) * 100 + '%';
      fill.style.background = meta.color;
      track.appendChild(fill);
      row.append(label, track, el('div', 'n num', compactNumber(n)));
      bars.appendChild(row);
    }
  }

  function filtered() {
    const q = $('search').value.trim().toLowerCase();
    const cat = $('catFilter').value;
    const kind = $('kindFilter').value;
    return blocked.filter((p) => {
      if (p.stub) return false;
      if (cat && p.category !== cat) return false;
      if (kind && (p.kind || 'post') !== kind) return false;
      if (q) {
        const hay = ((p.text || '') + ' @' + (p.handle || '') + ' ' + (p.name || '')).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderPost(p) {
    const li = el('li', 'post');
    const meta = CATEGORIES[p.category] || { label: 'Toxic', color: '#999' };

    let avatar;
    if (p.avatar) {
      avatar = el('img', 'avatar');
      avatar.src = p.avatar;
      avatar.alt = '';
      avatar.loading = 'lazy';
      avatar.referrerPolicy = 'no-referrer';
      avatar.addEventListener('error', () => avatar.replaceWith(el('div', 'avatar', (p.name || p.handle || '?')[0].toUpperCase())));
    } else {
      avatar = el('div', 'avatar', (p.name || p.handle || '?')[0].toUpperCase());
    }

    const body = el('div');
    const head = el('div', 'post-head');
    if (p.name) head.appendChild(el('span', 'name', p.name));
    if (p.handle) head.appendChild(el('span', 'handle', '@' + p.handle));
    head.append(el('span', 'dot', '·'), el('span', 'time', fmtTime(p.ts)), el('span', 'dot', '·'), el('span', 'kind', p.kind === 'reply' ? 'Reply' : 'Post'));

    const text = el('div', 'post-text', p.text);
    text.title = 'Click to reveal';
    text.addEventListener('click', () => text.classList.add('revealed'));

    const reasons = el('div', 'reasons');
    const chip = el('span', 'chip');
    const dot = el('i');
    dot.style.background = meta.color;
    chip.append(dot, meta.label);
    reasons.appendChild(chip);
    for (const r of p.reasons || []) {
      const span = el('span', 'reason');
      span.append(r.label + (r.match && r.match !== 'you' ? ': ' : ''));
      if (r.match && r.match !== 'you') span.appendChild(el('b', null, r.match));
      reasons.appendChild(span);
    }

    const actions = el('div', 'post-actions');
    if (p.url) {
      const a = el('a', 'btn small', 'Open on X');
      a.href = p.url;
      a.target = '_blank';
      a.rel = 'noopener';
      actions.appendChild(a);
    }
    if (p.handle) {
      const allowed = settings.allowedAccounts.map(normalizeHandle).includes(normalizeHandle(p.handle));
      const allowBtn = el('button', 'btn small', allowed ? `@${p.handle} is allowed` : `Not toxic · always allow @${p.handle}`);
      allowBtn.type = 'button';
      allowBtn.disabled = allowed;
      allowBtn.addEventListener('click', () => allowAccount(p.handle));
      actions.appendChild(allowBtn);
    }
    const del = el('button', 'btn small', 'Remove from list');
    del.type = 'button';
    del.addEventListener('click', () => removePost(p.id));
    actions.appendChild(del);

    body.append(head, text, reasons, actions);
    li.append(avatar, body);
    return li;
  }

  function renderFeed() {
    const list = filtered();
    const feed = $('feed');
    feed.replaceChildren(...list.slice(0, shown).map(renderPost));
    feed.classList.toggle('blurred', $('blurText').checked);

    const totalReal = blocked.filter((p) => !p.stub).length;
    $('emptyState').hidden = totalReal > 0;
    $('countLine').hidden = totalReal === 0;
    $('countLine').textContent =
      list.length === totalReal
        ? `${totalReal.toLocaleString()} blocked post${totalReal === 1 ? '' : 's'} saved in this browser`
        : `${list.length.toLocaleString()} of ${totalReal.toLocaleString()} match`;
    $('loadMore').hidden = list.length <= shown;
  }

  async function allowAccount(handle) {
    const h = normalizeHandle(handle);
    if (settings.allowedAccounts.map(normalizeHandle).includes(h)) return;
    await saveSettings({ allowedAccounts: settings.allowedAccounts.concat('@' + h) });
    renderFeed();
  }

  async function removePost(id) {
    blocked = blocked.filter((p) => p.id !== id);
    await chrome.storage.local.set({ blocked });
    renderStats();
    renderFeed();
  }

  // -------------------------------------------------------------- settings

  function renderSettings() {
    $('enabled').checked = $('enabledTop').checked = settings.enabled;
    $('powerLabel').textContent = settings.enabled ? 'On' : 'Paused';
    $('keepHistory').checked = settings.keepHistory;
    for (const group of ['sensitivity', 'displayMode']) {
      $(group).querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === settings[group])));
    }
    $('sensDesc').textContent = SENS_DESC[settings.sensitivity];
    document.querySelectorAll('[data-cat-toggle]').forEach((input) => {
      input.checked = !!settings.categories[input.dataset.catToggle];
    });
  }

  function renderListFields() {
    $('customBlockWords').value = settings.customBlockWords.join('\n');
    $('customAllowWords').value = settings.customAllowWords.join('\n');
    $('allowedAccounts').value = settings.allowedAccounts.join('\n');
  }

  function buildCategoryToggles() {
    const box = $('catToggles');
    for (const cat of ['hate', 'harassment', 'ragebait', 'negativity', 'profanity']) {
      const meta = CATEGORIES[cat];
      const row = el('div', 'setting');
      const info = el('div');
      const title = el('div', 'setting-title');
      const dot = el('span', 'cat-dot');
      dot.style.background = meta.color;
      title.append(dot, meta.label);
      info.append(title, el('div', 'setting-desc', CAT_DESC[cat]));
      const sw = el('span', 'switch');
      const input = el('input');
      input.type = 'checkbox';
      input.dataset.catToggle = cat;
      input.setAttribute('aria-label', meta.label);
      input.addEventListener('change', () => {
        saveSettings({ categories: Object.assign({}, settings.categories, { [cat]: input.checked }) });
      });
      sw.append(input, el('span'));
      row.append(info, sw);
      box.appendChild(row);
    }

    const sel = $('catFilter');
    for (const [cat, meta] of Object.entries(CATEGORIES)) {
      const o = el('option', null, meta.label);
      o.value = cat;
      sel.appendChild(o);
    }
  }

  const lines = (v) => [...new Set(v.split('\n').map((s) => s.trim()).filter(Boolean))];

  async function saveLists() {
    await saveSettings({
      customBlockWords: lines($('customBlockWords').value),
      customAllowWords: lines($('customAllowWords').value),
      allowedAccounts: lines($('allowedAccounts').value).map((h) => '@' + normalizeHandle(h))
    });
    renderListFields();
    $('savedMsg').textContent = 'Saved. Open X tabs update instantly.';
    setTimeout(() => ($('savedMsg').textContent = ''), 3000);
  }

  function exportData() {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), stats, settings, blocked }, null, 2)], {
      type: 'application/json'
    });
    const a = el('a');
    a.href = URL.createObjectURL(blob);
    a.download = `toxic-tweet-blocker-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function clearData() {
    if (!confirm('Delete all saved blocked posts and reset the counters? This cannot be undone.')) return;
    stats = emptyStats();
    blocked = [];
    await chrome.storage.local.set({ stats, blocked });
    renderStats();
    renderFeed();
  }

  // ------------------------------------------------------------------ test

  function runTest() {
    const box = $('testResult');
    const text = $('testInput').value;
    box.replaceChildren();
    if (!text.trim()) {
      box.appendChild(el('p', 'muted', 'Type or paste text above.'));
      return;
    }
    const r = classify(text, settings);
    const verdict = el('div', 'verdict');
    verdict.append(el('span', 'pill ' + (r.blocked ? 'block' : 'ok'), r.blocked ? 'Would be hidden' : 'Would be shown'));
    if (r.category) verdict.append(el('span', 'muted', (CATEGORIES[r.category] || {}).label || ''));
    box.appendChild(verdict);

    const scale = Math.max(THRESHOLDS.relaxed * 1.5, r.score);
    const meter = el('div', 'meter');
    const fill = el('div', 'meter-fill' + (r.blocked ? ' block' : ''));
    fill.style.width = Math.min(100, (r.score / scale) * 100) + '%';
    const mark = el('div', 'meter-mark');
    mark.style.left = (r.threshold / scale) * 100 + '%';
    meter.append(fill, mark);
    box.append(meter, el('div', 'meter-caption', `Score ${r.score} · hides at ${r.threshold} (${settings.sensitivity})`));

    if (r.reasons.length) {
      const table = el('table', 'reason-table');
      for (const reason of r.reasons) {
        const tr = el('tr');
        const td1 = el('td');
        const dot = el('span', 'cat-dot');
        dot.style.background = (CATEGORIES[reason.cat] || {}).color || '#999';
        td1.append(dot, reason.label + (reason.match ? ' — ' : ''));
        if (reason.match) td1.appendChild(el('b', null, reason.match));
        tr.append(td1, el('td', null, '+' + reason.weight));
        table.appendChild(tr);
      }
      box.appendChild(table);
    }
  }

  // ------------------------------------------------------------------ wire

  $('enabled').addEventListener('change', (e) => saveSettings({ enabled: e.target.checked }));
  $('enabledTop').addEventListener('change', (e) => saveSettings({ enabled: e.target.checked }));
  $('keepHistory').addEventListener('change', (e) => saveSettings({ keepHistory: e.target.checked }));
  for (const group of ['sensitivity', 'displayMode']) {
    $(group).addEventListener('click', (e) => {
      const b = e.target.closest('button[data-value]');
      if (b) saveSettings({ [group]: b.dataset.value });
    });
  }
  $('saveLists').addEventListener('click', saveLists);
  $('exportBtn').addEventListener('click', exportData);
  $('clearBtn').addEventListener('click', clearData);
  $('testInput').addEventListener('input', runTest);

  let searchTimer;
  $('search').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      shown = PAGE;
      renderFeed();
    }, 120);
  });
  $('catFilter').addEventListener('change', () => ((shown = PAGE), renderFeed()));
  $('kindFilter').addEventListener('change', () => ((shown = PAGE), renderFeed()));
  $('blurText').addEventListener('change', () => {
    localStorage.setItem('ttbBlur', $('blurText').checked ? '1' : '0');
    renderFeed();
  });
  $('loadMore').addEventListener('click', () => {
    shown += PAGE;
    renderFeed();
  });

  buildCategoryToggles();
  $('blurText').checked = localStorage.getItem('ttbBlur') !== '0';

  chrome.storage.local.get(['settings', 'stats', 'blocked'], (data) => {
    settings = mergeSettings(data.settings);
    stats = normalizeStats(data.stats);
    blocked = Array.isArray(data.blocked) ? data.blocked : [];
    renderSettings();
    renderListFields();
    renderStats();
    renderFeed();
    showTab();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.settings) {
      settings = mergeSettings(changes.settings.newValue);
      renderSettings();
    }
    if (changes.stats) {
      stats = normalizeStats(changes.stats.newValue);
      renderStats();
    }
    if (changes.blocked) {
      blocked = changes.blocked.newValue || [];
      renderStats();
      renderFeed();
    }
  });
})();
