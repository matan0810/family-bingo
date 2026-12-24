import { afterEach, describe, expect, it, vi } from 'vitest';
import { NEW_PLAYER, PLAYERS, ROLE, SETTINGS } from '../../tests/fixtures.mjs';
import { MAX_PLAYERS } from '../../shared/game/config';
import { parseBackup } from './backup';
import { draftOf, isDirty, withAdmin, withPlayer } from '../store/draft';

// No server here: only what is decided on the device.
vi.mock('./firebase', () => ({}));
vi.mock('@backend', () => ({}));

const { full } = SETTINGS;

describe('the draft of the game settings', () => {
  const alert = vi.fn();
  vi.stubGlobal('window', { alert });
  afterEach(() => alert.mockClear());

  it('is clean until something changes, and again when changed back', () => {
    const draft = draftOf(full);
    expect(isDirty(draft, full)).toBe(false);
    const other = withAdmin(draft, ROLE.player);
    expect(isDirty(other, full)).toBe(true);
    expect(isDirty(withAdmin(other, ROLE.player), full)).toBe(false);
    expect(isDirty({ ...draft, title: `${draft.title} ` }, full)).toBe(false);
    expect(isDirty({ ...draft, code: 'code' }, full)).toBe(true);
  });

  it('takes a new name, and refuses one that is empty, taken, unusable or too many', () => {
    const draft = draftOf(full);
    expect(withPlayer(draft, ` ${NEW_PLAYER} `)?.players.at(-1)).toBe(NEW_PLAYER);
    expect(alert).not.toHaveBeenCalled();
    const crowd = { ...draft, players: Array.from({ length: MAX_PLAYERS }, (_, k) => `p${k}`) };
    expect(withPlayer(draft, ' ')).toBeNull();
    expect(withPlayer(draft, PLAYERS[0])).toBeNull();
    expect(withPlayer(draft, 'a/b')).toBeNull();
    expect(withPlayer(crowd, NEW_PLAYER)).toBeNull();
    expect(alert).toHaveBeenCalledTimes(4);
  });
});

describe('a backup file', () => {
  const file = (more: object) => JSON.stringify({ app: 'family-bingo', settings: full, ...more });

  it('is refused when it is not one of ours, or holds no players', () => {
    expect(parseBackup('{}')).toBeNull();
    expect(parseBackup(JSON.stringify({ app: 'other', settings: full }))).toBeNull();
    expect(parseBackup(JSON.stringify({ app: 'family-bingo', settings: {} }))).toBeNull();
    expect(() => parseBackup('not json')).toThrow();
  });

  it('is read field by field, without what makes no sense', () => {
    const backup = parseBackup(
      file({
        secret: null,
        game: 'broken',
        looks: { [PLAYERS[0]]: 'not an emoji' },
        marks: { [PLAYERS[1]]: { marked: ['i1', 5], bingo: 'yes' } },
      }),
    );
    expect(backup).toMatchObject({ code: '', game: null, looks: {}, history: [] });
    expect(backup?.config).toEqual(full);
    expect(backup?.marks[PLAYERS[1]]).toMatchObject({ marked: ['i1'], bingo: false });
  });
});
