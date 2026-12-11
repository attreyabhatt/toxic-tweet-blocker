const path = '../src/';
require(path + 'shared.js');
const { classify } = require(path + 'classifier.js');
const S = (sens) => ({ sensitivity: sens });

const cases = [
  // [text, expected blocked at balanced]
  ['Just finished a great run this morning, feeling amazing!', false],
  ['Congrats to the team on the launch 🎉', false],
  ['I hate mondays lol', false],
  ['Take out the trash before the game tonight', false],
  ['This movie was terrible honestly', false],
  ['How to cope with stress at work: 5 tips', false],
  ['Found a chink in the armor of their defense', false],
  ['Unpopular opinion: pineapple on pizza is great', false],
  ['The new SpaceX launch is incredible to watch', false],
  ['you are such an idiot, nobody asked', true],
  ['kys loser', true],
  ['go back to your country', true],
  ['They are animals and should be deported', true],
  ['f*ck you, you absolute m0r0n', true],
  ['They don\'t want you to know this. WAKE UP PEOPLE!!! The left is destroying America', true],
  ['THIS IS ABSOLUTELY DISGUSTING AND EVERYONE INVOLVED SHOULD BE ASHAMED!!!', true],
  ['All immigrants are criminals', false],
  ['All immigrants are criminals and parasites, disgusting', true],
  ['what a pathetic clown 🤡🤡', true],
  ['I hope you die', true],
  ['n1gg3r', true],
  ['Liberals are evil and the worst thing to happen to this country', true],
  ['This is a disgrace. Absolutely vile, corrupt liars ruining everything. Sick of it.', true]
];

let fail = 0;
for (const [text, want] of cases) {
  const r = classify(text, S('balanced'));
  const relaxed = classify(text, S('relaxed')).blocked;
  const strict = classify(text, S('strict')).blocked;
  const ok = r.blocked === want;
  if (!ok) fail++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} score=${String(r.score).padEnd(4)} R/B/S=${+relaxed}${+r.blocked}${+strict} ${r.category || '-'} | ${text.slice(0, 60)}`);
  if (!ok) console.log('      ', r.reasons.map((x) => `${x.label}(${x.match})+${x.weight}`).join('; '));
}

// Custom lists
const c1 = classify('Huge crypto giveaway today', { customBlockWords: ['crypto giveaway'] });
const c2 = classify('I hate mondays so much, worst, awful, terrible', { customAllowWords: ['hate mondays'] });
const c3 = classify('you idiot', { categories: { harassment: false } });
console.log('custom block:', c1.blocked, c1.category, '| allow words score:', c2.score, '| harassment off:', c3.blocked);
console.log(fail ? `${fail} FAILED` : 'all passed');
