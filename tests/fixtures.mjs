// The test world, shared by the browser test and the unit tests. Tests derive every expectation
// from these values or from the app's own source (see source.mjs), so names, texts and amounts
// live here and nowhere else.

// players are made-up test names, on purpose not the real family
/** @type {[string, string, string, string, string, string]} */
export const PLAYERS = ['Ada', 'Ben', 'Cleo', 'Dov', 'Eli', 'Fay'];
export const ROLE = {
  owner: PLAYERS[2], // the one the browser test plays as, unless it says otherwise
  admin: PLAYERS[3],
  player: PLAYERS[0],
  other: PLAYERS[1],
  removed: PLAYERS[5], // left out where a test takes someone out
};
export const EXTRA_PLAYER = 'Gil',
  NEW_PLAYER = 'Hal';
export const UNKNOWN = 'not-a-player';
export const TITLE = 'Trip North',
  TITLE2 = 'Trip South';
export const SIZE = 3; // the board's size where a test does not choose one

/** Predictions: some about one person each, then general, group and odd ones. */
const n = PLAYERS.length;
const PLAIN = Array.from({ length: 36 }, (_, i) => ({
  id: `i${i}`,
  about: [PLAYERS[i % n] ?? ''],
  author: PLAYERS[(i + 2) % n] ?? '',
  text: `prediction ${i}`,
}));
export const NEW_ITEMS = [
  { id: 'g1', about: [], author: ROLE.other, text: 'general event by another player' },
  { id: 'g2', about: [ROLE.player, PLAYERS[4]], author: ROLE.admin, text: 'group event' },
  { id: 'g3', about: [], author: ROLE.owner, text: 'general event by me' },
  { id: 'g4', about: [ROLE.player, ROLE.other], author: ROLE.owner, text: 'group event by me' },
  // text that is HTML must show as text (and never run)
  {
    id: 'g5',
    about: [ROLE.admin],
    author: ROLE.other,
    text: `<img src=x onerror="window.XSS=1"><b>bold</b>`,
  },
];
export const ITEMS = [...PLAIN, ...NEW_ITEMS].map((i, at) => ({ ...i, at }));
export const byId = (id) => ITEMS.find((i) => i.id === id);
// what a rater may rate / what may go on a player's card
export const rateableFor = (p) => ITEMS.filter((i) => i.author !== p && !i.about.includes(p));
export const poolFor = (p) => ITEMS.filter((i) => !i.about.includes(p));
// the new items first, so they show up on every board size
export const cardFor = (p, size) =>
  [...NEW_ITEMS, ...PLAIN]
    .filter((i) => !i.about.includes(p))
    .slice(0, size * size)
    .map((i) => i.id);

// the game in play and ended: the owner has the main diagonal (a bingo), player k their first k
// cells; the marks are a minute apart from the start of play
export const PLAY_AT = 1790000000;
export const marksFor = (size) =>
  Object.fromEntries(
    PLAYERS.map((p, k) => {
      const c = cardFor(p, size);
      return [p, p === ROLE.owner ? c.filter((_, j) => j % (size + 1) === 0) : c.slice(0, k)];
    }),
  );
export const eventsFor = (size) =>
  Object.entries(marksFor(size))
    .flatMap(([player, ids]) => ids.map((item) => ({ item, player })))
    .map((e, k) => ({ ...e, at: { seconds: PLAY_AT + 60 * (k + 1) } }));
// a cell of the owner's that another player also has, marked by neither yet
export const nudgeFor = (size) =>
  cardFor(ROLE.owner, size).find(
    (id) => !marksFor(size)[ROLE.owner].includes(id) && !byId(id).about.includes(ROLE.other),
  );

export const RATINGS = [
  { item: rateableFor(ROLE.owner)[0].id, player: ROLE.owner, stars: 3 },
  { item: rateableFor(ROLE.owner)[1].id, player: ROLE.owner, stars: 0 },
  { item: rateableFor(ROLE.admin)[0].id, player: ROLE.admin, stars: 2 },
];
/** A wording the other admin suggests to the owner. */
export const SUGGESTION = {
  item: ITEMS.find((i) => i.author === ROLE.owner && !i.about.includes(ROLE.admin)).id,
  from: ROLE.admin,
  text: 'suggested wording',
};
export const HISTORY = [
  {
    at: PLAY_AT - 86400,
    size: 3,
    title: TITLE2,
    symbols: '🏖️ 🇬🇷',
    stamp: 'seal teal suez solid',
    results: PLAYERS.slice(0, 3).map((p, k) => ({
      p,
      place: k + 1,
      n: 9 - k * 2,
      bingo: k < 2,
      blackout: k === 0,
    })),
    prophets: PLAYERS.map((p, k) => ({ p, n: k % 3 })),
  },
];
const STAMPS = [
  'circle orange secular solid',
  'rect blue frank double',
  'hexagon green suez double',
  'triangle purple fredoka thick',
  'post red amatic dots',
  'shield pink karantina dash',
  'ticket teal secular dash',
  '',
];
/** More trips than a page of the passport holds, the last first: none, one and three symbols, and titles from short to the longest. */
export const LONG_HISTORY = ['', '🐠', '🏔️ 🏰 ✈️', '🏖️ 🇬🇷', '🚂', '🍕 🎡', '⛺ 🌲', '🎂'].map(
  (symbols, k) => ({
    ...HISTORY[0],
    at: PLAY_AT - 86400 * 40 * (k + 1),
    title: 'הדרך הארוכה מאוד לסבא וסבתא דרך כל הארץ '
      .repeat(2)
      .slice(0, [40, 26, 14, 34, 8, 20, 12, 30][k])
      .trim(),
    symbols,
    // The last has none of its own, as a game from before there were stamps.
    stamp: STAMPS[k],
  }),
);

/** What the site's admin tells everyone. */
export const NEWS = {
  he: 'מחר בערב האתר לא יעבוד במשך שעה, ואחר כך הכול חוזר כרגיל',
  en: 'Tomorrow evening the site will be down for an hour',
};

/** A privacy page built as the one the owner's sites share, in words of its own. */
const privacyPart = (words, id) => `
  <h1>${words[0]}</h1>
  <p>${words[1]} <a href="#${id}">${words[2]}</a></p>
  <h2>${words[3]}</h2>
  <p>${words[1]} <a href="https://example.com/policy" lang="en">Example</a></p>
  <h2 id="${id}">${words[2]}</h2>
  <ul>${`<li><strong>${words[3]}:</strong> ${words[1]}</li>`.repeat(30)}</ul>
  <p><a href="mailto:someone@example.com" dir="ltr">someone@example.com</a></p>`;
const PRIVACY_WORDS = {
  he: ['כותרת', 'פסקה לדוגמה.', 'החלק של המשחק', 'מה נשמר'],
  en: ['Heading', 'A sample paragraph.', 'The part of the game', 'What is kept'],
};
export const PRIVACY = {
  words: PRIVACY_WORDS,
  html: `<!doctype html><html lang="he" dir="rtl"><body><main>
  <p><a href="/">Sites</a></p>${privacyPart(PRIVACY_WORDS.he, 'bingo')}
  <div class="language" lang="en" dir="ltr">${privacyPart(PRIVACY_WORDS.en, 'bingo-en')}</div>
  </main></body></html>`,
};

/** An error of a visitor's device, as the admin reads it. */
export const DEVICE_ERROR = {
  id: 1,
  version: '1.2.3',
  message: "TypeError: Cannot read properties of undefined (reading 'title')",
  file: 'PassportDialog-A1b2C3d4.js',
  at: '12:3456',
  screen: 'passport',
  browsers: 'Chrome 140 · Android, Safari 18 · iOS',
  crash: true,
  devices: 2,
  lastAt: Date.UTC(2026, 11, 27),
};
