// UI checks: play and ended
import { readFileSync } from 'node:fs';
import {
  HISTORY,
  ITEMS,
  PLAYERS as P,
  PLAY_AT,
  ROLE,
  SIZE,
  byId,
  cardFor,
  marksFor,
} from '../../fixtures.mjs';
import {
  ME,
  check,
  done,
  isOpen,
  noOverflow,
  pagesOf,
  scenario,
  settled,
  sheet,
} from '../harness.mjs';
import { cardOf, checkStage, open, row, statusOf } from '../server.mjs';

const marked = (g, name) =>
  cardOf(g, name)
    .filter((c) => c.at !== null)
    .map((c) => c.id);

console.log('— play and ended');
for (const n of [2, 3, 4, 5])
  await scenario(async () => {
    const p = await open('play', { size: n, ctx: { viewport: { width: 360, height: 740 } } });
    check(
      `${n}×${n}: ${n * n} cells, bingo banner, places`,
      (await p.locator('.cell').count()) === n * n &&
        (await p.isVisible('#banner .banner')) &&
        (await p.locator('.score .place').count()) === P.length,
    );
    check(`${n}×${n}: no horizontal overflow at 360px`, await noOverflow(p));
    // readable: text of at least 10px, a short text (≤ 30 chars) whole, and rows of one height
    const look = await p.$$eval('.cell', (cs) =>
      cs.map((c) => {
        const t = c.querySelector('.txt');
        return {
          f: parseFloat(getComputedStyle(t).fontSize),
          cut: t.textContent.length <= 30 && t.scrollHeight > t.clientHeight + 1,
          h: Math.round(c.getBoundingClientRect().height),
        };
      }),
    );
    check(
      `${n}×${n}: cell text readable and whole, equal rows`,
      look.every((c) => c.f >= 10 && !c.cut) && new Set(look.map((c) => c.h)).size === 1,
      look,
    );
    await done(p);
  });
await scenario(async () => {
  const p = await open('play');
  const g = p.game;
  const before = marked(g, ME);
  const free = cardFor(ME, SIZE).find((id) => !before.includes(id));
  await p.click(`[data-cell="${g.key(free)}"]`);
  await settled(p);
  check(
    'tapping a cell only opens it: the full text, and nothing is marked yet',
    (await isOpen(p, 'cellDlg')) &&
      (await p.textContent('#cellText')) === byId(free).text &&
      marked(g, ME).length === before.length,
  );
  await p.click('#cellMark');
  await settled(p);
  check('marking keeps it', marked(g, ME).includes(free), marked(g, ME));
  check('…and the card shows it', await p.locator(`.cell.on[data-cell="${g.key(free)}"]`).count());
  await p.click(`[data-cell="${g.key(free)}"]`);
  check(
    'a marked cell offers to undo the mark',
    (await p.textContent('#cellMark')).includes('ביטול'),
  );
  await p.click('#cellMark');
  await settled(p);
  check('…which takes it back', JSON.stringify(marked(g, ME)) === JSON.stringify(before));

  await sheet(p, 'danger');
  for (const act of ['backRate', 'reset']) {
    p.promptAnswer = 'לא';
    await p.click(`[data-act="${act}"]`);
    await settled(p);
    check(
      `${act}: without typing the word nothing is wiped`,
      statusOf(g).status === 'play' && p.dialogs.at(-1).includes('מחיקה'),
    );
  }
  p.promptAnswer = 'מחיקה';
  await p.click('[data-act="backRate"]');
  await checkStage('play → rate', p, 'rate');
  check('…wipes the cards and their marks', !cardOf(g, ME).length);
  await done(p);
});
await scenario(async () => {
  const p = await open('play');
  await sheet(p);
  await p.click('[data-act="end"]');
  await checkStage('the game ends', p, 'ended');
  const past = row('SELECT * FROM past_games WHERE group_id = ?', p.game.id);
  check(
    '…and its results and prophets are in the history',
    JSON.parse(past.results).length === P.length && JSON.parse(past.prophets).length === P.length,
    past,
  );
  const { started_at } = row('SELECT started_at FROM groups WHERE id = ?', p.game.id);
  check('…keeping when it started', started_at === PLAY_AT * 1000, started_at);
  await done(p);
});
// the win condition: a full card (default) or the first line
await scenario(async () => {
  const full = await open('play');
  check(
    'full card mode: the rule says so, a bingo is a step on the way',
    (await full.textContent('#rule')).includes('כרטיס מלא') &&
      (await full.textContent('#banner')).includes('ממשיכים'),
  );
  await done(full);
  const p = await open('play', { win: 'line' });
  check(
    'first line mode: the rule says so',
    (await p.textContent('#rule')).includes('הבינגו הראשון מנצח'),
  );
  check(
    '…my bingo is the win',
    (await p.textContent('#banner')).includes('ניצחת') &&
      (await p.textContent('#score li:first-child')).includes(ME) &&
      (await p.textContent('#score')).includes('🏆 בינגו'),
  );
  await sheet(p);
  check('…and the next step shows it', (await p.textContent('.next')).includes('שורה ראשונה'));
  await p.click('[data-act="end"]');
  await checkStage('…and so it ends', p, 'ended');
  const { results } = row('SELECT results FROM past_games WHERE group_id = ?', p.game.id);
  check('…with me first', JSON.parse(results)[0].p === p.game.who[ME].id, results);
  await done(p);
});

// the owner gives one player a new card, from the game's tab
await scenario(async () => {
  const p = await open('play', { admin: true });
  const g = p.game;
  const who = P.find((x) => x !== ME && marksFor(SIZE)[x].length > 0);
  await sheet(p, 'new-card');
  check('…a row per player', (await p.locator('[data-card]').count()) === P.length);
  await p.click(`[data-card="${who}"]`);
  await settled(p);
  check('…asks first, naming the player', p.dialogs.at(-1).includes(who));
  const card = cardOf(g, who).map((c) => c.id);
  check(
    '…a new card of the same size, never about them, with no marks',
    card.length === SIZE * SIZE &&
      card.every((id) => !byId(id).about.includes(who)) &&
      JSON.stringify(card) !== JSON.stringify(cardFor(who, SIZE)) &&
      !marked(g, who).length,
    card,
  );
  check(
    '…and nobody else’s changes',
    P.filter((x) => x !== who).every(
      (x) =>
        JSON.stringify(cardOf(g, x).map((c) => c.id)) === JSON.stringify(cardFor(x, SIZE)) &&
        marked(g, x).length === marksFor(SIZE)[x].length,
    ),
  );
  await done(p);
  const ad = await open('play', { me: ROLE.admin, admin: true });
  check(
    "new card: only the owner has it (an admin doesn't)",
    (await ad.isVisible('[data-act="end"]')) && !(await pagesOf(ad)).includes('new-card'),
  );
  await done(ad);
});
await scenario(async () => {
  const p = await open('ended', { past: true });
  const most = Math.max(...P.map((x) => marked(p.game, x).length));
  const winner = await p.textContent('#winner');
  check(
    'ended: the winner is named, over their card',
    P.some((x) => marked(p.game, x).length === most && winner.includes(x)) &&
      (await p.locator('.wcard .board > .on').count()) === most,
    winner,
  );
  check(
    "ended: everyone else's card is there, by place, with its marks",
    (
      await p
        .locator('#everyone li')
        .evaluateAll((all) =>
          all.map((li) => [li.dataset.player, li.querySelectorAll('.board > .on').length]),
        )
    ).every(([x, n]) => marked(p.game, x).length === n) &&
      (await p.locator('#everyone li').count()) === P.length - 1,
  );
  await p.click('[data-cell] >> nth=0');
  check(
    "ended: a cell still opens with its text, but can't be marked",
    (await isOpen(p, 'cellDlg')) && !(await p.isVisible('#cellMark')),
  );
  await p.click('#cellDlg .x');
  check('history listed', (await p.locator('#hist li').count()) === HISTORY.length);
  const top = Math.max(...HISTORY[0].prophets.map((x) => x.n)),
    hist = await p.textContent('#hist');
  check(
    'history names the family prophets',
    HISTORY[0].prophets.filter((x) => x.n === top).every((x) => hist.includes(x.p)) &&
      HISTORY[0].prophets.filter((x) => x.n < top).every((x) => !hist.includes(`${x.p} (`)),
    hist,
  );
  // Taking it home: from the results, as either file.
  await p.click('[data-act="download"]');
  const take = async (name) => {
    const [file] = await Promise.all([p.waitForEvent('download'), p.click(`[data-set="${name}"]`)]);
    return { name: file.suggestedFilename(), bytes: readFileSync(await file.path()) };
  };
  const json = await take('json');
  const data = JSON.parse(json.bytes.toString());
  check(
    'the JSON has every result, card and prediction',
    json.name.endsWith('.json') &&
      data.results.length === P.length &&
      data.cards.length === P.length * SIZE ** 2 &&
      data.predictions.length === ITEMS.length,
    json.name,
  );
  const sheetFile = await take('xlsx');
  check(
    'the spreadsheet is one, and names the winner',
    sheetFile.name.endsWith('.xlsx') &&
      sheetFile.bytes.subarray(0, 2).toString() === 'PK' &&
      sheetFile.bytes.includes(data.results[0].player),
    sheetFile.name,
  );
  await done(p);
});
