import type { Role } from './capabilities.ts';
import type { Ceremony, Status, Win } from './game/config.ts';
import type { StampDesign } from './game/stamps.ts';
import type { PastResult, Prophet } from './game/types.ts';

/**
 * A group as one member may see it now (`GET /groups/:id`). What they may not know is not here
 * at all: DESIGN.md, "What each one sees". People are named by their members' ids.
 */
export interface GroupView {
  id: string;
  title: string;
  /** The emojis that stand for the trip. */
  symbols: string[];
  /** What it leaves in its players' passports. */
  stamp: StampDesign;
  version: number;
  me: string;
  members: MemberView[];
  status: Status;
  size?: number;
  win: Win;
  ceremony: Ceremony;
  startedAt?: number;
  /** How many predictions there are about each member, and general ones. */
  counts: { about: Record<string, number>; general: number };
  /** Those whose words this member may read. */
  predictions: PredictionView[];
  /** While rating. */
  rating?: RatingView;
  /** While playing, and after. */
  play?: PlayView;
  /** After the game. */
  reveal?: RevealView;
  history: PastGameView[];
}

export interface MemberView {
  id: string;
  name: string;
  role: Role;
  emoji?: string;
  /** Out of the game, their predictions put aside. A past game may still name them. */
  away?: true;
  /** Nobody holds the name yet. */
  waiting?: true;
}

export interface PredictionView {
  id: string;
  about: string[];
  text: string;
  at: number;
  /** To its author, to the raters and, after the game, to all. */
  author?: string;
}

export interface RatingView {
  /** How far each rater has come. */
  progress: { member: string; done: number; total: number }[];
  mine: { prediction: string; stars: number }[];
  /** Wordings suggested to me, and the predictions I suggested one for. */
  received: { id: string; prediction: string; from: string; text: string }[];
  sent: string[];
  /** To the admins, for making the cards: every prediction's people and stars, without words. */
  drawing?: { id: string; about: string[]; stars: number | null }[];
}

export interface PlayView {
  /** My card, in order; none where a prediction was deleted. */
  card: (string | null)[];
  scores: { member: string; cells: number; marked: number; bingoAt?: number; fullAt?: number }[];
  /** Who else marked what is on my card: never what is only on theirs. */
  also: { member: string; prediction: string; at: number }[];
  mine: { prediction: string; at: number }[];
}

export interface RevealView {
  cards: Record<string, { prediction: string | null; at: number | null }[]>;
  ratings: { prediction: string; member: string; stars: number }[];
}

/** A result may name a member whose account was deleted since: an id that `members` lacks. */
export interface PastGameView {
  id: string;
  at: number;
  title: string;
  size: number;
  results: PastResult[];
  prophets: Prophet[];
}

/** One of the groups a person is in (`GET /groups`). */
export interface GroupSummary {
  id: string;
  title: string;
  symbols?: string[];
  status: Status;
  members: { name: string; emoji?: string }[];
  /** This person's name in it. */
  me?: string;
  /** How many predictions this person wrote. */
  wrote?: number;
  /** When this game began: tells it from the group's earlier ones. */
  startedAt?: number;
  /** Once the cards are dealt: which cells of this person's card are marked, in order. */
  card?: boolean[];
  /** …and who is first, by name; nobody until something is marked. */
  first?: string[];
  /** This person's part in the group's finished games. */
  past?: {
    title: string;
    symbols?: string[];
    stamp: StampDesign;
    at: number;
    place: number;
    n: number;
  }[];
}

/** What an invite shows before joining (`GET /groups/:id/invite`). */
export interface InviteView {
  title: string;
  /** Whether a new name may join now, or only one that waits for its person. */
  open: boolean;
  names: { name: string; free: boolean; emoji?: string }[];
}

/** Someone I may invite (`GET /companions`): a friend, by the friendship's id, or someone I am in a game with, by their member's id there. */
export interface Companion {
  id: string;
  name: string;
  emoji: string;
  friend?: true;
}

/** A game that waits for my answer (`GET /invitations`). */
export interface InvitationView {
  id: string;
  group: string;
  title: string;
  symbols: string[];
  /** Whose game it is, by their name in it. */
  from: string;
  /** The name that waits for me. */
  name: string;
}
