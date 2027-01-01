import { STOPS, type Stop } from './admin.ts';
import { bool, DataError, list, oneOf, shape, str, type Read } from './check.ts';
import {
  CEREMONIES,
  COLORS,
  SIZES,
  STARS,
  STATUSES,
  WINS,
  type Ceremony,
  type Level,
  type Tuning,
} from './game/config.ts';
import { MAX_SYMBOLS, SYMBOLS } from './game/symbols.ts';
import { STAMPS } from './game/stamps.ts';
import { ID } from './ids.ts';
import { LIMITS } from './limits.ts';
import { PASSPORTS } from './passport.ts';
import { reportFields, type Report } from './reports.ts';
import { MESSAGE_DAYS } from './site.ts';

/** What the site sends the Worker, one reader a request: an unknown field or value is refused. */

/** At least one letter, digit, sign or emoji: a joiner alone, or a filler, looks like nothing. */
const SEEN = /[^\p{Default_Ignorable_Code_Point}\p{M}\p{Z}]/u;
/** Text as a person typed it: no control or direction marks, single spaces, never empty. */
const typed =
  (max: number): Read<string> =>
  (value, path) => {
    const text = str({ max: max * 4 })(value, path)
      .replace(/\s+/g, ' ')
      // Joiners stay: some emojis are made with them.
      .replace(/(?!\u200d)[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Cs}]/gu, '')
      // Again: what went may have stood between two.
      .replace(/ +/g, ' ')
      .trim();
    if (!SEEN.test(text) || text.length > max)
      throw new DataError(path, `not 1 to ${max} characters`);
    return text;
  };

export const readId = str({ max: 22, pattern: ID });
export const readNickname = typed(LIMITS.name);
const name = readNickname;
const title = typed(LIMITS.title);
const text = typed(LIMITS.text);
const level: Read<Level> = oneOf([0, 1, 2]);

/** Of the closed list, each once. */
const symbols: Read<string[]> = (value, path) => {
  const found = list(str({ max: 20 }), { max: MAX_SYMBOLS })(value, path);
  if (new Set(found).size < found.length || !found.every((one) => SYMBOLS.has(one)))
    throw new DataError(path, 'not symbols of the list');
  return found;
};

/** People to invite, by the ids they were shown with (`Companion`); never more than can play. */
const invite = list(readId, { max: LIMITS.playersPerGroup - 1 });
export const readInvitations = shape<{ invite: string[] }>({ invite }, {});
export const readCreateGroup = shape<{
  title: string;
  name: string;
  symbols?: string[];
  invite?: string[];
}>({ title, name }, { symbols, invite });
export const readSymbols = shape<{ symbols: string[] }>({ symbols }, {});
export const readStamp = STAMPS.read;
export const readPassport = PASSPORTS.read;
export const readTitle = shape<{ title: string }>({ title }, {});
/** `claim`: the name is in the group already, held by nobody, and the joiner says it is theirs. */
export const readJoin = shape<{ name: string; claim: boolean }>({ name, claim: bool }, {});
export const readName = shape<{ name: string }>({ name }, {});
/** Whom the admin looks for: the game's name and theirs, both in full. */
export const readFind = shape<{ title: string; name: string }>({ title, name }, {});
const line = typed(LIMITS.message);
/** The site's message to everyone, and for how many days. */
export const readNewMessage = shape<{
  he: string;
  en?: string;
  days: (typeof MESSAGE_DAYS)[number];
}>({ he: line, days: oneOf(MESSAGE_DAYS) }, { en: line });
/** What the site's admin stops, or allows again. */
export const readStop = shape<{ what: Stop; stop: boolean }>(
  { what: oneOf(STOPS), stop: bool },
  {},
);
/** A problem, in the words of whoever met it. */
export const readReport = shape<Report>({ ...reportFields, words: typed(LIMITS.report) }, {});
export const readRole = shape<{ role: 'admin' | 'member' }>(
  { role: oneOf(['admin', 'member']) },
  {},
);
/** The group's title, typed again: a deletion is never one tap. */
export const readConfirm = shape<{ confirm: string }>({ confirm: title }, {});
/** One of the closed list. */
export const readFace = oneOf([...COLORS.keys()]);
export const readEmoji = shape<{ emoji: string }>({ emoji: readFace }, {});

const about = list(readId, { max: LIMITS.playersPerGroup });
export const readPrediction = shape<{ about: string[]; text: string }>({ about, text }, {});
export const readText = shape<{ text: string }>({ text }, {});
export const readStars = shape<{ stars: number }>({ stars: oneOf(STARS) }, {});
export const readCeremony = shape<{ ceremony: Ceremony }>({ ceremony: oneOf(CEREMONIES) }, {});
export const readMark = shape<{ on: boolean }>({ on: bool }, {});

/**
 * Moving the game on. `from` is the phase the person saw: one that has changed since is refused,
 * so two admins never undo each other. The size, the win and the tuning are for making cards.
 */
export interface Move {
  from: (typeof STATUSES)[number];
  to: (typeof STATUSES)[number];
  deal?: { size: (typeof SIZES)[number]; win: (typeof WINS)[number]; tune: Tuning };
}
export const readMove = shape<Move>(
  { from: oneOf(STATUSES), to: oneOf(STATUSES) },
  {
    deal: shape<NonNullable<Move['deal']>>(
      {
        size: oneOf(SIZES),
        win: oneOf(WINS),
        tune: shape<Tuning>({ shared: level, stars: level, mix: level }, {}),
      },
      {},
    ),
  },
);
