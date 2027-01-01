/** The server's answers, checked field by field like anything else from outside. */
import { ACCOUNT_CODE } from '../../shared/account';
import { isAudit, type AuditEntry } from '../../shared/audit';
import { ROLES } from '../../shared/capabilities';
import {
  bool,
  isRecord,
  list,
  num,
  oneOf,
  orNull,
  safely,
  shape,
  str,
  type Read,
} from '../../shared/check';
import { CEREMONIES, STATUSES, WINS } from '../../shared/game/config';
import { STAMPS, type StampDesign } from '../../shared/game/stamps';
import { MAX_SYMBOLS } from '../../shared/game/symbols';
import { ID } from '../../shared/ids';
import { PASSPORTS, type PassportDesign } from '../../shared/passport';
import type { Card, Friend, FriendsView, Met } from '../../shared/friends/view';
import type {
  Companion,
  GroupSummary,
  GroupView,
  InvitationView,
  InviteView,
  MemberView,
  PastGameView,
  PlayView,
  PredictionView,
  RatingView,
  RevealView,
} from '../../shared/view';

const OPEN = { open: true };
const id = str({ max: 22, pattern: ID });
const text = str({ max: 1000 });
const symbols = list(text, { max: MAX_SYMBOLS });
/** A look this version of the site does not know is no reason to refuse the rest. */
const stamp: Read<StampDesign> = (value) => STAMPS.of(value, '');
const count = num({ min: 0, int: true });
const time = num({ min: 0, max: 1e14 });
const yes: Read<true> = oneOf([true]);
const record =
  <T>(read: Read<T>): Read<Record<string, T>> =>
  (value, path) =>
    isRecord(value)
      ? Object.fromEntries(
          Object.entries(value).map(([key, one]) => [id(key, path), read(one, `${path}.${key}`)]),
        )
      : {};

const member = shape<MemberView>(
  { id, name: text, role: oneOf(ROLES) },
  { emoji: text, away: yes, waiting: yes },
  OPEN,
);
const prediction = shape<PredictionView>(
  { id, about: list(id), text, at: time },
  { author: id },
  OPEN,
);
const rating = shape<RatingView>(
  {
    progress: list(
      shape<RatingView['progress'][number]>({ member: id, done: count, total: count }, {}, OPEN),
    ),
    mine: list(shape<RatingView['mine'][number]>({ prediction: id, stars: count }, {}, OPEN)),
    received: list(
      shape<RatingView['received'][number]>({ id, prediction: id, from: id, text }, {}, OPEN),
    ),
    sent: list(id),
  },
  {
    drawing: list(
      shape<NonNullable<RatingView['drawing']>[number]>(
        { id, about: list(id), stars: orNull(num({ min: 0 })) },
        {},
        OPEN,
      ),
    ),
  },
  OPEN,
);
const play = shape<PlayView>(
  {
    card: list(orNull(id)),
    scores: list(
      shape<PlayView['scores'][number]>(
        { member: id, cells: count, marked: count },
        { bingoAt: time, fullAt: time },
        OPEN,
      ),
    ),
    also: list(shape<PlayView['also'][number]>({ member: id, prediction: id, at: time }, {}, OPEN)),
    mine: list(shape<PlayView['mine'][number]>({ prediction: id, at: time }, {}, OPEN)),
  },
  {},
  OPEN,
);
const reveal = shape<RevealView>(
  {
    cards: record(
      list(
        shape<RevealView['cards'][string][number]>(
          { prediction: orNull(id), at: orNull(time) },
          {},
          OPEN,
        ),
      ),
    ),
    ratings: list(
      shape<RevealView['ratings'][number]>({ prediction: id, member: id, stars: count }, {}, OPEN),
    ),
  },
  {},
  OPEN,
);
const past = shape<PastGameView>(
  {
    id,
    at: time,
    title: text,
    size: count,
    results: list(
      shape<PastGameView['results'][number]>(
        { p: id, place: count, n: count, bingo: bool, blackout: bool },
        {},
        OPEN,
      ),
    ),
    prophets: list(shape<PastGameView['prophets'][number]>({ p: id, n: count }, {}, OPEN)),
  },
  {},
  OPEN,
);
const group = shape<GroupView>(
  {
    id,
    title: text,
    // A copy saved by 0.6.0 has none.
    symbols: (value, path) => symbols(value ?? [], path),
    stamp,
    version: count,
    me: id,
    members: list(member),
    status: oneOf(STATUSES),
    win: oneOf(WINS),
    ceremony: (value, path) => oneOf(CEREMONIES)(value ?? CEREMONIES[0], path),
    counts: shape<GroupView['counts']>({ about: record(count), general: count }, {}, OPEN),
    predictions: list(prediction),
    history: list(past),
  },
  { size: count, startedAt: time, rating, play, reveal },
  OPEN,
);
const summary = shape<GroupSummary>(
  {
    id,
    title: text,
    status: oneOf(STATUSES),
    members: list(shape<GroupSummary['members'][number]>({ name: text }, { emoji: text }, OPEN)),
  },
  {
    symbols,
    me: text,
    wrote: count,
    startedAt: time,
    card: list(bool),
    first: list(text),
    past: list(
      shape<NonNullable<GroupSummary['past']>[number]>(
        { title: text, stamp, at: time, place: count, n: count },
        { symbols },
        OPEN,
      ),
    ),
  },
  OPEN,
);
const invite = shape<InviteView>(
  {
    title: text,
    open: bool,
    names: list(
      shape<InviteView['names'][number]>({ name: text, free: bool }, { emoji: text }, OPEN),
    ),
  },
  {},
  OPEN,
);
const companion = shape<Companion>({ id, name: text, emoji: text }, { friend: yes }, OPEN);
const friend = shape<Friend>({ id, name: text, emoji: text }, {}, OPEN);
const friends = shape<FriendsView>(
  {
    asking: list(friend),
    friends: list(friend),
    met: list(shape<Met>({ id, name: text, emoji: text }, { asked: yes }, OPEN)),
    blocked: list(shape<FriendsView['blocked'][number]>({ id, name: text }, {}, OPEN)),
  },
  { card: shape<Card>({ name: text, emoji: text }, {}, OPEN) },
  OPEN,
);
const invitation = shape<InvitationView>(
  { id, group: id, title: text, symbols, from: text, name: text },
  {},
  OPEN,
);
const logged = shape<{ at: number; actor: string | null; action: string; subject: string | null }>(
  { at: time, actor: orNull(id), action: text, subject: orNull(id) },
  {},
  OPEN,
);

/** What the server says of the account signed in. */
export interface Me {
  /** Names the account to the site's owner, and opens nothing by itself. */
  code: string;
  admin: boolean;
  passport: PassportDesign;
}
const me = shape<Me>(
  {
    code: str({ pattern: ACCOUNT_CODE }),
    admin: bool,
    passport: (value) => PASSPORTS.of(value, ''),
  },
  {},
  OPEN,
);

/** What `read` makes of a value, or undefined when it is not that. */
export const checked = <T>(read: Read<T>) => safely(read, (why) => console.warn('answer', why));
export const readGroup = checked(group);
export const readGroups = checked(list(summary));
export const readInviteView = checked(invite);
export const readFriends = checked(friends);
export const readCompanions = checked(list(companion));
export const readInvitations = checked(list(invitation));
export const readMe = checked(me);
/** Without what this version of the site has no words for. */
export const readLog = (value: unknown): AuditEntry[] | undefined =>
  checked(list(logged))(value)?.flatMap(({ action, ...entry }) =>
    isAudit(action) ? [{ ...entry, action }] : [],
  );
