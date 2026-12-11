/* On-device toxicity classifier for Toxic Tweet Blocker.
 *
 * Scores a post with weighted lexicons and patterns in five categories:
 * hate, harassment, ragebait, negativity, profanity. Nothing leaves the browser.
 *
 * NOTE: this file necessarily contains slurs and hateful phrases so it can
 * recognise and hide them. They exist only as detection patterns.
 */
(function (root) {
  'use strict';

  const THRESHOLDS = { relaxed: 8, balanced: 5, strict: 3 };

  // Each rule: category, weight, label, list of regex fragments.
  // `each: true` => every distinct matched term adds the weight (up to `max` terms).
  const RULES = [
    // ---------------------------------------------------------------- HATE
    {
      cat: 'hate', w: 10, label: 'Racial or ethnic slur',
      terms: [
        'nigg(?:er|ers|uh|uhs)', 'n[i1]gg[e3]rs?', 'sand ?niggers?', 'chinks?(?! in (?:the|his|her|their|our|my) armou?r)',
        'gooks?', 'spics?', 'wetbacks?', 'kikes?', 'ragheads?', 'towelheads?', 'beaners?', 'jigaboos?',
        'porch ?monkeys?', 'coons?', 'pakis?', 'zipperheads?', 'camel ?jockeys?', 'gyppos?', 'golliwogs?'
      ]
    },
    { cat: 'hate', w: 6, label: 'Slur', terms: ['niggas?', 'niggaz', 'faggots?', 'fags?', 'trann(?:y|ies)', 'dykes?', 'shemales?'] },
    {
      cat: 'hate', w: 8, label: 'Hate-group code or conspiracy',
      terms: [
        '1488', '14 ?88', 'white power', 'white genocide', 'great replacement', 'race traitors?', 'heil hitler',
        'sieg heil', 'gas the \\w+', 'holocaust (?:never happened|is a (?:hoax|lie|myth))',
        '(?:the )?jews? (?:control|run|own) (?:the |everything|all)', 'zionist pigs?', 'mud ?races?', 'jungle bunn(?:y|ies)'
      ]
    },
    {
      cat: 'hate', w: 8, label: 'Dehumanizing language',
      terms: [
        'subhumans?', 'untermensch',
        '(?:they|these|those|them|you|all of them)(?: people| guys)? (?:are|r) (?:just |all |nothing but |literally )?(?:animals|vermin|savages|parasites|cockroaches|rats|filth|subhuman|apes|monkeys|pigs|a disease|a plague|a cancer|an infestation)',
        'go back to (?:your|ur|their|where (?:you|they)) (?:own )?(?:country|countries|homeland|jungle|cave|desert|came from)',
        'send (?:them|em|\'em) (?:all )?back',
        '(?:should|must|need to|needs to|deserve to|ought to) (?:all )?be (?:deported|exterminated|gassed|lynched|wiped out|eradicated|sterili[sz]ed)',
        '(?:deport|exterminate|eradicate|kill) (?:all|every) (?:of )?(?:them|muslims|jews|immigrants|blacks|mexicans|indians|asians|arabs|gays|migrants|refugees|whites|christians|hindus)'
      ]
    },
    {
      cat: 'hate', w: 4, label: 'Stereotyping a group',
      terms: [
        '(?:all|most|every|typical) (?:muslims?|jews?|blacks?|black people|whites?|white people|mexicans?|immigrants?|migrants?|indians?|asians?|chinese|arabs?|gays?|trans people|women|men|females|males|christians?|hindus?|africans?|latinos?|refugees?|foreigners) (?:are|r|is|should|deserve|need to|always)'
      ]
    },

    // ---------------------------------------------------------- HARASSMENT
    {
      cat: 'harassment', w: 10, label: 'Threat or self-harm encouragement',
      terms: [
        'kill (?:your ?self|ur ?self|yo ?self|yourselves)', 'kys', 'neck (?:your ?self|ur ?self)', 'unalive (?:your ?self|ur ?self)',
        'go (?:and )?die', 'drink bleach', 'rope (?:your ?self|ur ?self)',
        'hope (?:you|u|ya|he|she|they|your family) (?:die|dies|get raped|gets raped|get cancer|gets cancer|rot|burn)',
        'i(?:\'ll| will| am going to|\'m going to|m gonna| gonna|\'m gonna) (?:kill|murder|hurt|stab|shoot|beat|rape) (?:you|u|ya|your)',
        '(?:should|deserves? to|needs? to) (?:be )?(?:shot|hanged|hung|killed|raped|beaten|executed)'
      ]
    },
    {
      cat: 'harassment', w: 2.5, label: 'Insult', each: true, max: 3,
      terms: [
        'idiots?', 'idiotic', 'morons?', 'moronic', 'imbeciles?', 'dumb ?ass(?:es)?', 'dumb', 'stupid', 'losers?', 'clowns?',
        'brain ?dead', 'retard(?:s|ed)?', 'tards?', 'scum(?:bags?)?', 'garbage (?:human|person|people)', 'pieces? of (?:shit|sht|trash|garbage|crap)',
        'degenerates?', 'cucks?', 'libtards?', 'trumptards?', 'demonrats?', 'rethuglicans?', 'snowflakes?', 'bootlickers?',
        'grifters?', 'shills?', 'incels?', 'bozos?', 'dimwits?', 'halfwits?', 'cretins?', 'dipshits?', 'jackass(?:es)?',
        'numbskulls?', 'waste of (?:space|oxygen|air|skin|sperm)', 'ugly', 'fat ?ass', 'pathetic', 'worthless',
        'maga (?:cult|idiots?|morons?|clowns?)', 'leftist scum', 'woke (?:mob|idiots?|morons?)', 'sub ?human',
        'cunts?', 'whores?', 'sluts?', 'skanks?', 'hoes?'
      ]
    },
    {
      cat: 'harassment', w: 2, label: 'Hostile dismissal', each: true, max: 2,
      terms: [
        'shut (?:the (?:fuck|hell) )?up', 'stfu', 'gtfo', 'nobody asked', 'no one asked', 'who asked', 'cry (?:more|about it)',
        'cope (?:harder|more|and seethe)', 'seethe', 'mald(?:ing)?', 'ratio(?:\'?d)?', 'l \\+ ratio', 'touch grass',
        'get a life', 'kick rocks', 'eat shit', 'go to hell', 'rot in hell', 'burn in hell', 'f off', 'eff off',
        '(?:you|u)(?:\'re| are|re| r) (?:a joke|delusional|braindead|insane|disgusting|a disgrace|clueless|trash|garbage)'
      ]
    },

    // ------------------------------------------------------------ RAGE BAIT
    {
      cat: 'ragebait', w: 3.5, label: 'Rage bait', each: true, max: 2,
      terms: [
        '(?:they|the media|the government|the elites?|nobody|no one|big tech) (?:don\'t|dont|doesn\'t|do not|won\'t|wont) want you to (?:know|see|hear|read)',
        'wake up,? (?:people|america|sheeple|everyone|folks)', 'sheeple', 'let that sink in', 'this should be illegal',
        'how is this (?:even )?legal',
        '(?:is|are) (?:destroying|ruining|killing) (?:america|this country|our country|the country|society|the west|western civili[sz]ation|everything|our kids|our children|our nation)',
        '(?:the )?(?:left|right|liberals|conservatives|democrats|republicans|leftists|right ?wingers|libs|dems|maga|feminists|boomers|gen ?z|zoomers|millennials|woke people|immigrants) (?:are|is) (?:evil|the enemy|destroying|ruining|a cancer|a disease|insane|mentally ill|brainwashed|the problem|why)',
        'end of (?:western )?civili[sz]ation', '(?:retweet|rt|like|share|repost) (?:this )?if you (?:agree|think|believe)',
        'if you (?:disagree|don\'t agree|dont agree),? (?:unfollow|block|you\'re|you are|youre)', 'say it louder',
        'i\'?m (?:so )?(?:sick|tired) (?:and tired )?of (?:these|those|people|liberals|conservatives|the left|the right|women|men|immigrants|foreigners)',
        'absolutely (?:disgusting|disgraceful|vile|unacceptable|insane|sickening)', 'outrageous', 'an? (?:absolute |total |complete )?disgrace',
        'you people', 'this is why (?:nobody|no one|we can\'t|women|men|i hate|america)', 'people like (?:you|this|that|them) (?:are|should|need)',
        'enough is enough', 'we are at war', 'civil war is coming'
      ]
    },
    {
      cat: 'ragebait', w: 2, label: 'Engagement bait', each: true, max: 2,
      terms: [
        'unpopular opinion', 'hot take', 'change my mind', 'fight me', 'i said what i said',
        '(?:why is )?(?:nobody|no one) (?:is )?talking about', 'controversial (?:opinion|take)', 'am i wrong\\??',
        'this will trigger', 'triggered', 'agree or disagree'
      ]
    },
    {
      cat: 'ragebait', w: 1.5, label: 'Outrage headline', each: true, max: 2,
      terms: ['destroys', 'slams', 'obliterates', 'eviscerates', 'humiliates', 'torches', 'rips into', 'blasts', 'demolishes', 'shuts down', 'goes off on']
    },

    // ----------------------------------------------------------- NEGATIVITY
    {
      cat: 'negativity', w: 1, label: 'Negative tone', each: true, max: 6,
      terms: [
        'hate', 'hated', 'hating', 'hates', 'awful', 'worst', 'terrible', 'horrible', 'disgusting', 'evil', 'vile', 'garbage',
        'trash', 'annoying', 'gross', 'useless', 'failure', 'miserable', 'hopeless', 'doomed', 'disaster', 'corrupt',
        'liars?', 'lying', 'scam', 'fraud', 'ruined', 'ruining', 'destroying', 'sick of', 'fed up', 'furious', 'angry',
        'enraged', 'toxic', 'despise', 'loathe', 'cringe', 'embarrassing', 'shameful', 'shame on', 'ridiculous',
        'sickening', 'nauseating', 'unbearable', 'insufferable', 'hypocrites?', 'traitors?', 'pathetic', 'clown show'
      ]
    },

    // ------------------------------------------------------------ PROFANITY
    {
      cat: 'profanity', w: 1.5, label: 'Profanity', each: true, max: 3,
      terms: [
        'f+u+c+k+\\w*', 'fck\\w*', 'fk', 'fuk\\w*', 'phuck\\w*', 'motherf\\w+', 'mf', 'sh[i1]t\\w*', 'sht', 'bullshit',
        'bitch(?:es|y|ing)?', 'btch', 'bastards?', 'ass ?holes?', 'a-holes?', 'dick(?:head)?s?', 'pricks?', 'twats?', 'wankers?',
        'piss off', 'pissed'
      ]
    },
    { cat: 'profanity', w: 0.5, label: 'Mild profanity', each: true, max: 2, terms: ['wtf', 'damn', 'crap', 'goddamn', 'smh', 'af'] }
  ];

  // Compile rules once.
  RULES.forEach((r) => {
    r.re = new RegExp('(?:^|[^a-z0-9])(' + r.terms.join('|') + ')(?=$|[^a-z0-9])', 'gi');
  });

  const SECOND_PERSON = /(?:^|[^a-z])(?:you|your|you're|youre|ur|u|ya|yall|y'all|ure|yourself)(?=$|[^a-z])/i;
  const ANGRY_EMOJI = /(?:\u{1F92C}|\u{1F621}|\u{1F620}|\u{1F4A2}|\u{1F92E})/gu; // 🤬 😡 😠 💢 🤮
  const INSULT_EMOJI = /(?:\u{1F595}|\u{1F921}|\u{1F4A9})/gu; // 🖕 🤡 💩

  const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's' };

  function baseNormalize(text) {
    return String(text || '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/https?:\/\/\S+/g, ' ')
      .replace(/(^|\s)@\w+/g, ' ')
      .replace(/[​-‍﻿­]/g, '')
      .replace(/[‘’`´]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/(.)\1{2,}/g, '$1$1') // "fuuuuck" -> "fuuck", "sooo" -> "soo"
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Undo leetspeak and masking (f*ck, n1gg3r, sh!t) only inside tokens with letters.
  function deleet(t) {
    return t.replace(/\S+/g, (tok) => {
      if (!/[a-z]/.test(tok)) return tok;
      let out = tok.replace(/[013457@$]/g, (c) => LEET[c]);
      out = out.replace(/([a-z])[!|]+(?=[a-z])/g, '$1i');
      out = out.replace(/([a-z])[*#_.\-]+(?=[a-z])/g, '$1');
      return out;
    });
  }

  function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function phraseRegex(word) {
    const w = baseNormalize(word);
    if (!w) return null;
    return new RegExp('(?:^|[^a-z0-9])' + escapeRegex(w) + '(?=$|[^a-z0-9])', 'i');
  }

  // Cache compiled custom regexes keyed by the word list.
  const customCache = new Map();
  function compileList(list) {
    const key = (list || []).join('\u0001');
    if (!customCache.has(key)) {
      if (customCache.size > 20) customCache.clear();
      customCache.set(key, (list || []).map((w) => ({ word: w, re: phraseRegex(w) })).filter((x) => x.re));
    }
    return customCache.get(key);
  }

  function collectMatches(re, a, b) {
    const found = new Set();
    for (const s of a === b ? [a] : [a, b]) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(s)) !== null) {
        found.add(m[1].trim());
        if (m.index === re.lastIndex) re.lastIndex++;
      }
    }
    return [...found];
  }

  /**
   * classify(text, settings) -> {
   *   blocked, score, threshold, category, reasons: [{cat,label,weight,match}], byCategory
   * }
   */
  function classify(rawText, settings) {
    const s = settings || {};
    const enabledCats = Object.assign(
      { hate: true, harassment: true, ragebait: true, negativity: true, profanity: true },
      s.categories || {}
    );
    const threshold = THRESHOLDS[s.sensitivity] || THRESHOLDS.balanced;

    let plain = baseNormalize(rawText);
    let leet = deleet(plain);

    // Remove user's allowed words/phrases before scoring.
    for (const { re } of compileList(s.customAllowWords)) {
      const g = new RegExp(re.source, 'gi');
      plain = plain.replace(g, ' ');
      leet = leet.replace(g, ' ');
    }

    const reasons = [];
    const add = (cat, label, weight, match) => {
      if (cat !== 'custom' && !enabledCats[cat]) return;
      reasons.push({ cat, label, weight, match });
    };

    // Custom block words: always block.
    for (const { word, re } of compileList(s.customBlockWords)) {
      if (re.test(plain) || re.test(leet)) add('custom', 'Your keyword', 100, word);
    }

    let hostileHit = false;
    for (const r of RULES) {
      const matches = collectMatches(r.re, plain, leet);
      if (!matches.length) continue;
      const n = r.each ? Math.min(matches.length, r.max || matches.length) : 1;
      add(r.cat, r.label, r.w * n, matches.slice(0, n).join(', '));
      if (r.cat === 'harassment' || (r.cat === 'profanity' && r.w >= 1.5)) hostileHit = true;
    }

    // Insults/profanity aimed at a person ("you idiot", "f*** you").
    if (hostileHit && SECOND_PERSON.test(plain)) add('harassment', 'Aimed at someone', 2.5, 'you');

    // Shouting: mostly upper-case text of reasonable length.
    const letters = String(rawText || '').replace(/https?:\/\/\S+|@\w+|#\w+/g, '').match(/\p{L}/gu) || [];
    if (letters.length >= 15) {
      const upper = letters.filter((c) => c !== c.toLowerCase() && c === c.toUpperCase()).length;
      if (upper / letters.length > 0.7) add('ragebait', 'ALL-CAPS shouting', 2, 'CAPS');
    }
    if (/[!?]{3,}|!{2,}\?|\?!{2,}/.test(rawText || '')) add('ragebait', 'Excessive punctuation', 1, '!!!');

    const angry = (String(rawText || '').match(ANGRY_EMOJI) || []).length;
    if (angry) add('ragebait', 'Angry emoji', Math.min(angry, 2) * 1.5, 'emoji');
    const insultEmoji = (String(rawText || '').match(INSULT_EMOJI) || []).length;
    if (insultEmoji) add('harassment', 'Insulting emoji', Math.min(insultEmoji, 2) * 1.5, 'emoji');

    const byCategory = {};
    let score = 0;
    for (const r of reasons) {
      byCategory[r.cat] = (byCategory[r.cat] || 0) + r.weight;
      score += r.weight;
    }

    // Primary category = the one contributing most; hate wins ties.
    const order = ['custom', 'hate', 'harassment', 'ragebait', 'profanity', 'negativity'];
    let category = null;
    for (const c of order) {
      if (byCategory[c] && (!category || byCategory[c] > byCategory[category])) category = c;
    }

    score = Math.round(score * 10) / 10;
    return { blocked: score >= threshold, score, threshold, category, reasons, byCategory };
  }

  const api = { classify, THRESHOLDS, _normalize: baseNormalize, _deleet: deleet };
  root.TTBClassifier = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
