import { describe, expect, it } from 'vitest';
import type { AuditEntry } from '../../shared/audit';
import { en } from '../i18n/en';
import { he } from '../i18n/he';
import { START, UNTOLD, type State } from '../store/store';
import { gameData } from './data';
import { fileName } from './fileName';
import { sheetsOf } from './sheets';
import { xlsx } from './xlsx';

const AT = { seconds: 1_700_000_000 };
const NOW = new Date('2026-01-02T03:04:05Z');
const marks = (marked: string[]) => ({
  marked,
  bingo: marked.length > 1,
  blackout: false,
  bingoAt: marked.length > 1 ? AT : null,
  blackoutAt: null,
});
const item = (id: string, about: string[], text?: string, author = 'Ada') => ({
  id,
  about,
  author,
  weight: 1,
  at: AT,
  ...(text !== undefined && { text }),
});
const ended: State = {
  ...START,
  me: 'Ada',
  config: { title: 'Trip', players: ['Ada', 'Ben'], owners: ['Ada'], admins: [] },
  items: [
    item('a', ['Ben'], '=1+1'),
    item('b', [], 'tea & <cake> 🍰'),
    item('c', ['Ada'], 'c', 'Ben'),
    item('d', ['Ada', 'Ben'], 'd', 'Ben'),
  ],
  ratings: [
    { item: 'a', player: 'Ada', stars: 3 },
    { item: 'a', player: 'Ben', stars: 2 },
  ],
  game: {
    status: 'ended',
    size: 2,
    cards: { Ada: ['a', 'b', 'c', 'd'], Ben: ['b', 'c', 'd', 'a'] },
  },
  marks: { Ada: marks(['a', 'b']), Ben: marks([]) },
  events: { a_Ada: { item: 'a', player: 'Ada', at: AT } },
};

describe('what may be taken home', () => {
  it('is the whole game once it ended', () => {
    const data = gameData(ended, 'Trip', NOW);
    expect(data.results.map((r) => [r.player, r.marked, r.cells])).toEqual([
      ['Ada', 2, 4],
      ['Ben', 0, 4],
    ]);
    expect(data.cards).toHaveLength(8);
    expect(data.predictions[0]).toEqual({
      text: '=1+1',
      about: ['Ben'],
      author: 'Ada',
      stars: 2.5,
      markedBy: [{ player: 'Ada', at: new Date(AT.seconds * 1000).toISOString() }],
    });
    expect(data).not.toHaveProperty('log');
  });

  it('is never what this player may not see yet', () => {
    const playing: State = {
      ...ended,
      items: [item('a', ['Ben'], 'told', UNTOLD), item('secret', ['Ada'], undefined, UNTOLD)],
      game: { ...ended.game, status: 'play' },
    };
    const data = gameData(playing, 'Trip', NOW);
    expect(data.predictions).toEqual([
      { text: 'told', about: ['Ben'], author: null, stars: 2.5, markedBy: [] },
    ]);
    expect(data.cards).toEqual([]);
    expect(data.results).toEqual([]);
    expect(JSON.stringify(data)).not.toContain('secret');
  });

  it('names people in the log, also those who are gone', () => {
    const log: AuditEntry[] = [{ at: 0, actor: 'x', action: 'member.add', subject: 'gone' }];
    const data = gameData(ended, 'Trip', NOW, log, (id) => (id === 'x' ? 'Ada' : null));
    const t = en;
    expect(sheetsOf(data, t).at(-1)?.rows).toEqual([
      [new Date(0), 'Ada', t.group.logged['member.add'](t.group.former)],
    ]);
  });
});

/** The files of a zip that stores them as they are. */
function unzip(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer);
  const read = (from: number, length: number) =>
    new TextDecoder().decode(bytes.slice(from, from + length));
  const files = new Map<string, string>();
  for (let at = 0; view.getUint32(at, true) === 0x04034b50;) {
    const size = view.getUint32(at + 18, true);
    const name = view.getUint16(at + 26, true);
    files.set(read(at + 30, name), read(at + 30 + name, size));
    at += 30 + name + size;
  }
  return files;
}

describe('the spreadsheet', () => {
  it('has a sheet for each table that has something in it, in each language', () => {
    for (const t of [he, en]) {
      const sheets = sheetsOf(gameData(ended, 'Trip', NOW), t);
      expect(sheets.map((s) => s.name)).toEqual([
        t.sheets.results,
        t.sheets.predictions,
        t.sheets.cards,
      ]);
      for (const { head, rows } of sheets)
        for (const row of rows) expect(row).toHaveLength(head.length);
      expect(unzip(xlsx(sheets, true)).get('xl/worksheets/sheet1.xml')).toContain(
        'rightToLeft="1"',
      );
    }
  });

  it('keeps what was typed as text: no formula, no markup, no control character', () => {
    const files = unzip(
      xlsx(
        [{ name: 'a/b:c', head: ['h'], rows: [['=1+1'], ['<b> & "x"\u0007'], [3], [null]] }],
        false,
      ),
    );
    const sheet = files.get('xl/worksheets/sheet1.xml');
    expect(sheet).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1</t>');
    expect(sheet).toContain('&lt;b&gt; &amp; &quot;x&quot;<');
    expect(sheet).not.toContain('<f>');
    expect(files.get('xl/workbook.xml')).toContain('name="a b c"');
  });
});

it('names the file after the game, with no folder and no hidden type', () => {
  expect(fileName('טיול צפון 2026 🏔️', '2026-01-02', 'xlsx')).toBe(
    'טיול_צפון_2026_2026-01-02.xlsx',
  );
  expect(fileName('../../etc/a.exe\u202e', '2026-01-02', 'json')).toBe('etcaexe_2026-01-02.json');
  expect(fileName('🏔️', '2026-01-02', 'json')).toBe('bingo_2026-01-02.json');
});
