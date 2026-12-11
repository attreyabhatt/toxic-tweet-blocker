// Seeds demo data (fake accounts) into the mock chrome.storage used for
// rendering Chrome Web Store screenshots. Requires shared.js + classifier.js.
(function () {
  const st = document.createElement('style');
  st.textContent = '*{transition:none!important;animation:none!important}';
  document.documentElement.appendChild(st);
  const now = Date.now();
  const H = 3600 * 1000;
  const raw = [
    ['outrage_daily', 'Outrage Daily', 'post', 0.1, "They don't want you to know this. WAKE UP PEOPLE!!! The left is destroying America"],
    ['replyguy_88', 'reply guy', 'reply', 0.3, 'you are such an idiot, nobody asked 🤡'],
    ['doom_feed', 'Doom Feed', 'post', 0.9, 'This is a disgrace. Absolutely vile, corrupt liars ruining everything. Sick of it.'],
    ['spicy_takes', 'Spicy Takes', 'post', 1.4, 'Unpopular opinion: you people are absolutely DISGUSTING!!!'],
    ['anon_4471', 'anon', 'reply', 2.2, 'go back to your country, they are animals'],
    ['ratio_king', 'Ratio King', 'reply', 3.1, 'L + ratio + cope harder, nobody cares what you think loser'],
    ['mad_online', 'Mad Online', 'reply', 4.6, 'shut up you absolute clown 🤡🤡 get a life'],
    ['bait_central', 'Bait Central', 'post', 6.0, 'RT if you agree: liberals are destroying this country. Let that sink in.'],
    ['grumpy_gus', 'Gus', 'reply', 7.5, 'worst take ever, pathetic. you are delusional']
  ];
  const settings = Object.assign({}, TTB.DEFAULT_SETTINGS);
  const blocked = raw.map(([handle, name, kind, hoursAgo, text], i) => {
    const r = TTBClassifier.classify(text, settings);
    return {
      id: String(1800000000000000000 + i),
      url: null,
      handle, name, kind, text,
      avatar: '',
      category: r.category,
      score: r.score,
      reasons: r.reasons.map((x) => ({ cat: x.cat, label: x.label, match: x.match })),
      ts: now - hoursAgo * H
    };
  });
  const stats = {
    total: 1284,
    today: 47,
    day: TTB.todayKey(),
    byCategory: { harassment: 512, ragebait: 389, hate: 171, negativity: 142, profanity: 70 }
  };
  if (!location.search.includes('noseed')) {
    localStorage.setItem('mockChromeStore', JSON.stringify({ settings, stats, blocked }));
  }

  // Pre-fill the dashboard's "Test the filter" tab for its screenshot.
  if (location.hash === '#test') {
    window.addEventListener('load', () => {
      const t = document.getElementById('testInput');
      t.value = "Unpopular opinion: you people are absolutely DISGUSTING!!! They don't want you to know this.";
      t.dispatchEvent(new Event('input'));
    });
  }
})();
