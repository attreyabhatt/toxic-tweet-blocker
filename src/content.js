/* Content script: watches the X / Twitter timeline, classifies each post
 * and reply, and hides the toxic ones. */
(function () {
  'use strict';

  const { mergeSettings, normalizeHandle, CATEGORIES } = globalThis.TTB;
  const { classify } = globalThis.TTBClassifier;

  // X ships two page structures: the newer one (div[role=article] with a
  // data-href permalink and "<id>-text" / "<id>-author" children) and the
  // older data-testid one. Support both.
  const ARTICLE_SEL = 'div[role="article"][data-href*="/status/"], article[data-testid="tweet"]';
  const TEXT_SEL = '[id$="-text"], [data-testid="tweetText"]';
  const AUTHOR_SEL = '[id$="-author"], [data-testid="User-Name"]';
  const AVATAR_SEL = '[data-post-avatar] img, [data-testid="Tweet-User-Avatar"] img, img[src*="/profile_images/"]';
  const CELL_SEL = '[data-testid="cellInnerDiv"], li[data-index]';

  let settings = mergeSettings();
  let allowedAccounts = new Set();
  let observer = null;
  let scheduled = false;
  let alive = true;

  const reportedIds = new Set(); // posts already reported this page session
  const revealedIds = new Set(); // posts the user chose to "Show anyway"

  // ------------------------------------------------------------------ setup

  function applySettings(raw) {
    settings = mergeSettings(raw);
    allowedAccounts = new Set(settings.allowedAccounts.map(normalizeHandle));
  }

  function extensionAlive() {
    try {
      return alive && !!chrome.runtime && !!chrome.runtime.id;
    } catch (e) {
      return false;
    }
  }

  function shutdown() {
    alive = false;
    if (observer) observer.disconnect();
  }

  chrome.storage.local.get('settings', (data) => {
    applySettings(data.settings);
    start();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.settings) return;
    applySettings(changes.settings.newValue);
    rescanAll();
  });

  function start() {
    observer = new MutationObserver(scheduleScan);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    scan();
  }

  function scheduleScan() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      if (!extensionAlive()) return shutdown();
      scan();
    }, 120);
  }

  function rescanAll() {
    document.querySelectorAll(ARTICLE_SEL).forEach((a) => {
      delete a.dataset.ttbKey;
    });
    scan();
  }

  // --------------------------------------------------------------- extract

  function hash(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }

  function parseStatus(href) {
    const m = String(href || '').match(/^(?:https?:\/\/(?:mobile\.)?(?:x|twitter)\.com)?\/([^/?#]+)\/status\/(\d+)/);
    return m ? { handle: m[1], id: m[2], url: `https://x.com/${m[1]}/status/${m[2]}` } : null;
  }

  function extract(article) {
    // Only the post's own text, not text inside a nested/quoted post.
    const textEls = [...article.querySelectorAll(TEXT_SEL)].filter((el) => el.closest(ARTICLE_SEL) === article);
    const text = textEls.map((el) => el.innerText || el.textContent || '').join('\n').trim();

    // Permalink: data-href on the new layout, else the link wrapping <time>.
    let status = parseStatus(article.getAttribute('data-href'));
    if (!status) {
      const timeEl = article.querySelector('a[href*="/status/"] time');
      const link = timeEl ? timeEl.closest('a') : article.querySelector('a[id$="-time"], a[href*="/status/"]');
      status = link && parseStatus(link.getAttribute('href'));
    }
    const id = status ? status.id : null;
    const url = status ? status.url : null;
    let handle = status ? status.handle : '';

    let name = '';
    const author = article.querySelector(AUTHOR_SEL);
    if (author) {
      const raw = author.innerText || '';
      name = raw.split('\n')[0].replace(/\s?@\w{1,15}.*$/, '').trim();
      const h = raw.match(/@(\w{1,15})/);
      if (h) handle = h[1];
    }

    const avatarImg = article.querySelector(AVATAR_SEL);
    const avatar = avatarImg ? avatarImg.src : '';

    // A reply: shows "Replying to", or is any post other than the focal one on a status page.
    const pageMatch = location.pathname.match(/\/status\/(\d+)/);
    const isReply = !!article.querySelector('[id$="-reply"]') || !!(pageMatch && id && id !== pageMatch[1]);
    const kind = isReply ? 'reply' : 'post';

    return { text, id: id || 'h' + hash(handle + text), url, handle, name, avatar, kind };
  }

  // ----------------------------------------------------------- hide / show

  function reveal(article) {
    article.classList.remove('ttb-hidden', 'ttb-blur', 'ttb-removed');
    if (article._ttbPlaceholder) {
      article._ttbPlaceholder.remove();
      article._ttbPlaceholder = null;
    }
    if (article._ttbBlurCover) {
      article._ttbBlurCover.remove();
      article._ttbBlurCover = null;
    }
    const cell = article.closest(CELL_SEL);
    if (cell) cell.classList.remove('ttb-cell-removed');
  }

  function showAnyway(article, id, ev) {
    ev.preventDefault();
    ev.stopPropagation();
    revealedIds.add(id);
    reveal(article);
  }

  function hide(article, info, result) {
    const catLabel = (CATEGORIES[result.category] || {}).label || 'Toxic';
    const mode = settings.displayMode;

    if (mode === 'remove') {
      article.classList.add('ttb-removed');
      const cell = article.closest(CELL_SEL);
      if (cell) cell.classList.add('ttb-cell-removed');
      return;
    }

    if (mode === 'blur') {
      article.classList.add('ttb-blur');
      const cover = document.createElement('button');
      cover.type = 'button';
      cover.className = 'ttb-blur-cover';
      cover.innerHTML = '<span class="ttb-shield"></span><span></span>';
      cover.lastChild.textContent = `${catLabel} hidden · click to show`;
      cover.addEventListener('click', (ev) => showAnyway(article, info.id, ev));
      article.appendChild(cover);
      article._ttbBlurCover = cover;
      return;
    }

    // placeholder (default)
    article.classList.add('ttb-hidden');
    const ph = document.createElement('div');
    ph.className = 'ttb-placeholder';
    ph.setAttribute('role', 'note');
    const label = document.createElement('span');
    label.className = 'ttb-label';
    label.innerHTML = '<span class="ttb-shield"></span>';
    label.append(
      document.createTextNode(`${info.kind === 'reply' ? 'Reply' : 'Post'} hidden: `),
      Object.assign(document.createElement('strong'), { textContent: catLabel })
    );
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ttb-show';
    btn.textContent = 'Show';
    btn.addEventListener('click', (ev) => showAnyway(article, info.id, ev));
    ph.append(label, btn);
    ph.addEventListener('click', (ev) => ev.stopPropagation());
    article.parentElement.insertBefore(ph, article);
    article._ttbPlaceholder = ph;
  }

  // ----------------------------------------------------------- processing

  function processArticle(article) {
    const info = extract(article);
    const key = info.id + ':' + hash(info.text) + ':' + (settings.enabled ? 1 : 0);
    if (article.dataset.ttbKey === key) return;
    article.dataset.ttbKey = key;

    reveal(article); // reset (X recycles DOM nodes for different posts)

    if (!settings.enabled || !info.text) return;
    if (revealedIds.has(info.id)) return;
    if (info.handle && allowedAccounts.has(normalizeHandle(info.handle))) return;

    const result = classify(info.text, settings);
    if (!result.blocked) return;

    hide(article, info, result);
    report(info, result);
  }

  function report(info, result) {
    if (reportedIds.has(info.id)) return;
    reportedIds.add(info.id);
    if (!extensionAlive()) return shutdown();
    const post = {
      id: info.id,
      url: info.url,
      handle: info.handle,
      name: info.name,
      avatar: info.avatar,
      kind: info.kind,
      text: info.text.slice(0, 1200),
      category: result.category,
      score: result.score,
      reasons: result.reasons.map((r) => ({ cat: r.cat, label: r.label, match: r.match })),
      page: location.pathname,
      ts: Date.now()
    };
    try {
      chrome.runtime.sendMessage({ type: 'TTB_BLOCKED', post }, () => void chrome.runtime.lastError);
    } catch (e) {
      shutdown();
    }
  }

  function scan() {
    document.querySelectorAll(ARTICLE_SEL).forEach((article) => {
      try {
        processArticle(article);
      } catch (e) {
        // Never break the page because of one odd post.
      }
    });
  }
})();
