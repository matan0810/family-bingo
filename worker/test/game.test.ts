import { describe, expect, it } from 'vitest';
import { STAMPS } from '../../shared/game/stamps';
import { LIMITS } from '../../shared/limits';
import type { GroupSummary, GroupView } from '../../shared/view';
import { TITLE } from '../../tests/fixtures.mjs';
import { env } from './client';
import {
  as,
  count,
  DEAL,
  family,
  meanwhile,
  move,
  predict,
  predictions,
  read,
  refusal,
  through,
  view,
  type Family,
  type Person,
} from './family';

const at = (f: Family, id: string, what = '') => `/groups/${f.id}/predictions/${id}${what}`;
const mark = (f: Family, who: Person, id: string, on = true) =>
  as(who, 'POST', at(f, id, '/mark'), { on });
const player = (f: Family): Person => {
  const [one] = f.players;
  if (!one) throw new Error('no player');
  return one;
};
/** Everything stored of the predictions, which no answer may give away. */
const stored = () =>
  env.DB.raw
    .prepare(
      `SELECT p.id, p.text, p.author, (SELECT json_group_array(member) FROM about
         WHERE prediction = p.id) AS about FROM predictions p`,
    )
    .all()
    .map((r) => ({
      id: String(r.id),
      text: String(r.text),
      author: String(r.author),
      about: JSON.parse(String(r.about)) as string[],
    }));

async function playing(size = 4) {
  const f = await family(size);
  await predictions(f);
  await through(f, 'rate', 'play');
  return f;
}

describe('what each one sees', () => {
  /** The words in a whole answer, whatever part of it they are in. */
  const wordsIn = (group: GroupView) => {
    const all = JSON.stringify(group);
    return stored()
      .filter((p) => all.includes(JSON.stringify(p.text)))
      .map((p) => p.id)
      .sort();
  };
  const ids = (list: { id: string }[]) => list.map((p) => p.id).sort();

  it('while writing: only one’s own', async () => {
    const f = await family();
    await predictions(f);
    for (const who of f.everyone)
      expect(wordsIn(await view(f, who))).toEqual(ids(stored().filter((p) => p.author === who.id)));
  });

  it('while rating: the raters see all but what is about them; a player, only their own', async () => {
    const f = await family();
    await predictions(f);
    await through(f, 'rate');
    for (const who of f.everyone) {
      const group = await view(f, who);
      const rater = who === f.owner || who === f.admin;
      expect(wordsIn(group)).toEqual(
        ids(stored().filter((p) => p.author === who.id || (rater && !p.about.includes(who.id)))),
      );
      expect(group.rating?.drawing !== undefined).toBe(rater);
    }
  });

  it('while playing: one’s own and one’s card, and of others’ cards only what is shared', async () => {
    const f = await playing();
    for (const who of f.everyone) {
      const { play } = await view(f, who);
      const [cell] = play?.card ?? [];
      if (cell) await read(await mark(f, who, cell));
    }
    for (const who of f.everyone) {
      const group = await view(f, who);
      const card = new Set(group.play?.card);
      const shown = stored().filter((p) => p.author === who.id || card.has(p.id));
      expect(wordsIn(group)).toEqual(ids(shown));
      for (const p of stored().filter((p) => p.about.includes(who.id)))
        expect(JSON.stringify(group)).not.toContain(p.id);
      // Whose a prediction on the card is stays for the end.
      for (const p of group.predictions) expect(p.author).toBe(p.author && who.id);
      for (const m of group.play?.also ?? []) expect(card.has(m.prediction)).toBe(true);
    }
  });

  it('after the game: everything', async () => {
    const f = await playing();
    await through(f, 'ended');
    for (const who of f.everyone) {
      const group = await view(f, who);
      expect(wordsIn(group)).toEqual(ids(stored()));
      expect(group.predictions.every((p) => p.author)).toBe(true);
      expect(Object.keys(group.reveal?.cards ?? {})).toHaveLength(f.everyone.length);
    }
  });
});

describe('writing predictions', () => {
  it('is never about oneself, about one twice, or about a stranger', async () => {
    const f = await family(3);
    const other = await family(2).then((g) => g.owner);
    for (const about of [[f.owner.id], [f.admin.id, f.admin.id], [other.id], ['x']])
      expect(
        await refusal(
          await as(f.owner, 'POST', `/groups/${f.id}/predictions`, { about, text: 'x' }),
        ),
      ).toEqual([400, 'bad-request']);
    const long = { about: [], text: 'x'.repeat(LIMITS.text + 1) };
    expect((await as(f.owner, 'POST', `/groups/${f.id}/predictions`, long)).status).toBe(400);
  });

  it('keeps who it is about in order, the subject first', async () => {
    const f = await family(4);
    const about = [...f.players, f.admin];
    const id = await predict(f, f.owner, about, 'in order');
    const mine = (await view(f, f.owner)).predictions.find((p) => p.id === id);
    expect(mine?.about).toEqual(about.map((p) => p.id));
  });

  it('is the author’s alone to change, and no other is told it is there', async () => {
    const f = await family(3);
    const id = await predict(f, f.owner, [f.admin], 'mine');
    for (const [method, path, body] of [
      ['POST', at(f, id, '/text'), { text: 'theirs' }],
      ['DELETE', at(f, id), undefined],
    ] as const)
      expect(await refusal(await as(player(f), method, path, body))).toEqual([404, 'not-found']);
    await read(await as(f.owner, 'POST', at(f, id, '/text'), { text: ' new \n words ' }));
    expect((await view(f, f.owner)).predictions[0]?.text).toBe('new words');
    await read(await as(f.owner, 'DELETE', at(f, id)));
    expect(count('about')).toBe(0);
  });

  it(`stops at ${LIMITS.predictionsPerMember} each`, async () => {
    const f = await family(2);
    const add = env.DB.raw.prepare('INSERT INTO predictions VALUES (?, ?, ?, ?, 1)');
    for (let k = 0; k < LIMITS.predictionsPerMember; k++) add.run(`p${k}`, f.id, f.owner.id, 'x');
    const more = await as(f.owner, 'POST', `/groups/${f.id}/predictions`, { about: [], text: 'x' });
    expect(await refusal(more)).toEqual([409, 'too-many']);
  });
});

describe('rating', () => {
  it('is for what is neither one’s own nor about one, from 0 to 3', async () => {
    const f = await family(3);
    const id = await predict(f, player(f), [f.owner], 'about the owner');
    const own = await predict(f, f.admin, [player(f)], 'the admin’s');
    await through(f, 'rate');
    const rate = (who: Person, which: string, stars: unknown) =>
      as(who, 'POST', at(f, which, '/stars'), { stars });
    expect((await rate(f.owner, id, 3)).status).toBe(404);
    expect((await rate(f.admin, own, 3)).status).toBe(404);
    for (const stars of [-1, 4, 1.5, '3'])
      expect((await rate(f.admin, id, stars)).status).toBe(400);
    await read(await rate(f.admin, id, 3));
    const group = await read(await rate(f.admin, id, 0));
    expect(group.rating?.mine).toEqual([{ prediction: id, stars: 0 }]);
    expect(group.rating?.progress).toEqual([
      { member: f.owner.id, done: 0, total: 1 },
      { member: f.admin.id, done: 1, total: 1 },
    ]);
  });

  it('may suggest a wording, seen by its author and its rater, until the phase ends', async () => {
    const f = await family(3);
    const id = await predict(f, player(f), [f.owner], 'first');
    await through(f, 'rate');
    const offer = (text: string) => as(f.admin, 'POST', at(f, id, '/suggestion'), { text });
    await read(await offer('second'), 201);
    expect((await read(await offer('third'), 201)).rating?.sent).toEqual([id]);
    expect(JSON.stringify(await view(f, f.owner))).not.toContain('third');
    const [got] = (await view(f, player(f))).rating?.received ?? [];
    expect(got).toMatchObject({ prediction: id, from: f.admin.id, text: 'third' });
    const path = `/groups/${f.id}/suggestions/${got?.id}`;
    expect((await as(f.owner, 'POST', path, {})).status).toBe(404);
    const taken = await read(await as(player(f), 'POST', path, {}));
    expect(taken.predictions[0]?.text).toBe('third');
    expect(taken.rating?.received).toEqual([]);

    await read(await offer('fourth'), 201);
    await through(f, 'entry');
    expect(count('suggestions')).toBe(0);
  });
});

describe('the phases', () => {
  it('move only as they may, by who saw the phase as it is', async () => {
    const f = await family();
    await predictions(f);
    expect(await refusal(await move(f, f.owner, 'entry', 'play'))).toEqual([400, 'bad-request']);
    await read(await move(f, f.owner, 'entry', 'rate'));
    expect(await refusal(await move(f, f.admin, 'entry', 'rate'))).toEqual([409, 'wrong-phase']);
    expect((await move(f, f.owner, 'rate', 'ended')).status).toBe(400);
  });

  it('refuse, whole, what the game has moved past meanwhile', async () => {
    const f = await family();
    const id = await predict(f, f.owner, [f.admin], 'before');
    meanwhile(() => env.DB.raw.exec("UPDATE groups SET status = 'play'"));
    const late = await as(f.owner, 'POST', at(f, id, '/text'), { text: 'after' });
    expect(await refusal(late)).toEqual([409, 'wrong-phase']);
    expect(stored().map((p) => p.text)).toEqual(['before']);
  });

  it('allow writing only while writing, and wording until the cards are made', async () => {
    const f = await playing();
    const [mine] = (await view(f, f.owner)).predictions.filter((p) => p.author === f.owner.id);
    const id = mine?.id ?? '';
    for (const [method, path, body] of [
      ['POST', `/groups/${f.id}/predictions`, { about: [], text: 'late' }],
      ['DELETE', at(f, id), undefined],
      ['POST', at(f, id, '/text'), { text: 'late' }],
      ['POST', `/groups/${f.id}/names`, { name: 'Late' }],
      ['DELETE', `/groups/${f.id}/members/${f.admin.id}`, undefined],
      ['DELETE', `/groups/${f.id}/predictions`, { confirm: TITLE }],
    ] as const)
      expect(await refusal(await as(f.owner, method, path, body)), path).toEqual([
        409,
        'wrong-phase',
      ]);
  });

  it('do not start a game without a full card for everyone', async () => {
    const f = await family(3);
    await predictions(f, 1);
    await through(f, 'rate');
    const big = { from: 'rate', to: 'play', deal: { ...DEAL, size: 5 } };
    const answer = await as(f.owner, 'POST', `/groups/${f.id}/phase`, big);
    expect(await refusal(answer)).toEqual([409, 'not-enough']);
    expect((await view(f, f.owner)).status).toBe('rate');
  });
});

describe('playing', () => {
  it('gives everyone a full card with nothing about them on it', async () => {
    const f = await playing();
    const about = new Map(stored().map((p) => [p.id, p.about]));
    for (const who of f.everyone) {
      const card = (await view(f, who)).play?.card ?? [];
      expect(new Set(card).size).toBe(DEAL.size ** 2);
      for (const id of card) expect(about.get(id ?? '')).not.toContain(who.id);
    }
  });

  it('marks one’s own card only, and keeps the first time', async () => {
    const f = await playing();
    const card = new Set((await view(f, f.owner)).play?.card);
    const elsewhere = stored().find((p) => !card.has(p.id))?.id ?? '';
    expect(await refusal(await mark(f, f.owner, elsewhere))).toEqual([404, 'not-found']);
    const [id = ''] = [...card].flatMap((c) => c ?? []);
    await read(await mark(f, f.owner, id));
    env.DB.raw.exec('UPDATE cards SET marked_at = 5 WHERE marked_at IS NOT NULL');
    expect((await read(await mark(f, f.owner, id))).play?.mine).toEqual([
      { prediction: id, at: 5 },
    ]);
    expect((await read(await mark(f, f.owner, id, false))).play?.mine).toEqual([]);
  });

  it('tells everyone the score, a full card with its time', async () => {
    const f = await playing();
    for (const id of (await view(f, f.owner)).play?.card ?? [])
      await read(await mark(f, f.owner, id ?? ''));
    const score = (await view(f, player(f))).play?.scores.find((s) => s.member === f.owner.id);
    expect(score).toMatchObject({ cells: DEAL.size ** 2, marked: DEAL.size ** 2 });
    expect(score?.fullAt).toBeGreaterThanOrEqual(score?.bingoAt ?? Infinity);
  });

  it('tells the home screen my card and who is first, once something is marked', async () => {
    const f = await playing();
    const home = async (who: Person) =>
      (await read<GroupSummary[]>(await as(who, 'GET', '/groups')))[0];
    const none = Array<boolean>(DEAL.size ** 2).fill(false);
    expect(await home(f.admin)).toMatchObject({ card: none, first: [] });
    expect((await home(f.admin))?.wrote).toBeGreaterThan(0);
    const [, second] = (await view(f, f.owner)).play?.card ?? [];
    await read(await mark(f, f.owner, second ?? ''));
    expect((await home(f.owner))?.card).toEqual(none.map((_, k) => k === 1));
    // Another's marks are not told: only who leads.
    expect(await home(f.admin)).toMatchObject({ card: none, first: [f.owner.name] });
  });

  it('tells the home screen what each finished game was for me', async () => {
    const f = await playing();
    const [first] = (await view(f, f.owner)).play?.card ?? [];
    await read(await mark(f, f.owner, first ?? ''));
    const past = async (who: Person) =>
      (await read<GroupSummary[]>(await as(who, 'GET', '/groups')))[0]?.past;
    expect(await past(f.owner)).toEqual([]);
    await move(f, f.owner, 'play', 'ended');
    expect(await past(f.owner)).toMatchObject([{ title: TITLE, place: 1, n: 1 }]);
    expect(await past(f.admin)).toMatchObject([{ title: TITLE, place: 2, n: 0 }]);
    // A symbol chosen after the end is the ended game's too.
    const choose = (symbols: string[]) =>
      as(f.owner, 'POST', `/groups/${f.id}/symbols`, { symbols });
    expect((await read(await choose(['⛺', '🇮🇱']))).symbols).toEqual(['⛺', '🇮🇱']);
    expect((await past(f.owner))?.[0]?.symbols).toEqual(['⛺', '🇮🇱']);
    expect(await refusal(await move(f, f.owner, 'ended', 'entry'))).toEqual([400, 'bad-request']);
    for (const bad of [['x'], ['⛺', '⛺'], ['⛺', '🇮🇱', '🚗', '🌲']])
      expect((await choose(bad)).status).toBe(400);
  });

  it('leaves the stamp it was given in the passports of its players', async () => {
    const f = await playing();
    const design = STAMPS.of('ticket teal amatic dash', '');
    const choose = (who: Person, body: unknown) => as(who, 'POST', `/groups/${f.id}/stamp`, body);
    const past = async (who: Person) =>
      (await read<GroupSummary[]>(await as(who, 'GET', '/groups')))[0]?.past?.[0]?.stamp;
    // One nobody chose stays as it is when the game ends, and is the same for all.
    const { stamp } = await view(f, f.owner);
    await move(f, f.owner, 'play', 'ended');
    expect(await past(f.owner)).toEqual(stamp);
    expect(await past(player(f))).toEqual(stamp);
    // Chosen after the end, it is the ended game's too.
    expect((await read(await choose(f.admin, design))).stamp).toEqual(design);
    expect(await past(player(f))).toEqual(design);
    expect((await choose(player(f), design)).status).toBe(403);
    for (const bad of [{}, { ...design, ink: 'gold' }, { ...design, more: 1 }])
      expect((await choose(f.owner, bad)).status).toBe(400);
  });

  it('a new card starts one player over, and nobody else', async () => {
    const f = await playing();
    for (const who of [f.owner, f.admin]) {
      const [id] = (await view(f, who)).play?.card ?? [];
      await read(await mark(f, who, id ?? ''));
    }
    const group = await read(
      await as(f.owner, 'POST', `/groups/${f.id}/members/${f.admin.id}/card`, {}),
    );
    const marked = Object.fromEntries(group.play?.scores.map((s) => [s.member, s.marked]) ?? []);
    expect([marked[f.admin.id], marked[f.owner.id]]).toEqual([0, 1]);
    expect(new Set((await view(f, f.admin)).play?.card).size).toBe(DEAL.size ** 2);
  });

  it('goes on when an account is deleted: its cells turn free', async () => {
    const f = await playing();
    expect((await as(player(f), 'DELETE', '/me')).status).toBe(204);
    for (const who of [f.owner, f.admin]) {
      for (const id of (await view(f, who)).play?.card ?? [])
        if (id) await read(await mark(f, who, id));
      const group = await view(f, who);
      const mine = group.play?.scores.find((s) => s.member === who.id);
      if (group.play?.card.some((id) => id)) expect(mine?.fullAt).toBeDefined();
    }
  });
});

describe('the end', () => {
  it('goes to the history with places and prophets, until its owner deletes them', async () => {
    const f = await playing();
    for (const id of (await view(f, f.owner)).play?.card ?? [])
      await read(await mark(f, f.owner, id ?? ''));
    await through(f, 'ended');
    const [past] = (await view(f, f.admin)).history;
    expect(past).toMatchObject({ title: TITLE, size: DEAL.size });
    expect(past?.results[0]).toEqual({
      p: f.owner.id,
      place: 1,
      n: DEAL.size ** 2,
      bingo: true,
      blackout: true,
    });
    expect(past?.prophets.reduce((sum, { n }) => sum + n, 0)).toBe(DEAL.size ** 2);
    expect(await refusal(await mark(f, f.owner, stored()[0]?.id ?? ''))).toSatisfy(
      ([status]: unknown[]) => status === 404 || status === 409,
    );

    const wipe = (what: string) =>
      as(f.owner, 'DELETE', `/groups/${f.id}/${what}`, { confirm: TITLE });
    await read(await wipe('history'));
    expect(count('past_games')).toBe(0);
  });

  it('counts a cell marked at the very moment the game ends', async () => {
    const f = await playing();
    const [first] = (await view(f, f.owner)).play?.card ?? [];
    meanwhile(() => mark(f, f.owner, first ?? ''));
    await through(f, 'ended');
    const [past] = (await view(f, f.owner)).history;
    expect(past?.results.find(({ p }) => p === f.owner.id)?.n).toBe(1);
    expect(count('past_games')).toBe(1);
  });

  it('is not needed to delete the predictions: that is for the writing', async () => {
    const f = await family();
    await predictions(f);
    const wipe = () => as(f.owner, 'DELETE', `/groups/${f.id}/predictions`, { confirm: TITLE });
    await through(f, 'rate');
    expect(await refusal(await wipe())).toEqual([409, 'wrong-phase']);
    await through(f, 'entry');
    await read(await wipe());
    expect([count('predictions'), count('ratings')]).toEqual([0, 0]);
  });
});

describe('how the results are uncovered', () => {
  it('is chosen by an admin, in any phase, from a closed list', async () => {
    const f = await playing();
    const choose = (ceremony: string) =>
      as(f.owner, 'POST', `/groups/${f.id}/ceremony`, { ceremony });
    expect((await view(f, f.owner)).ceremony).toBe('places');
    expect((await choose('race')).status).toBe(200);
    expect((await view(f, player(f))).ceremony).toBe('race');
    await move(f, f.owner, 'play', 'ended');
    expect((await choose('cards')).status).toBe(200);
    expect((await choose('fireworks')).status).toBe(400);
    expect((await view(f, f.owner)).ceremony).toBe('cards');
  });
});
