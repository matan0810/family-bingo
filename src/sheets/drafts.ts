import { useRef, useState } from 'react';
import { isRecord } from '../../shared/check';
import { MAX_LENGTH } from '../../shared/game/config';
import { readStored } from '../hooks/storage';
import { SAVED } from '../saved';

// Predictions typed and not saved yet, by whom they are about. They wait in this tab alone
// (`sessionStorage`), through a refresh or a session that ended, and go with the tab. Kept by
// the member who wrote them, so nobody else who plays in this tab is shown them.

export interface Draft {
  text: string;
  involved: readonly string[];
}
export type Drafts = Readonly<Record<string, Draft>>;

const keyOf = (member: string) => `${SAVED.draft}:${member}`;
const isEmpty = ({ text, involved }: Draft) => !text && !involved.length;

export function parseDrafts(value: unknown): Drafts | undefined {
  if (!isRecord(value)) return undefined;
  const drafts = Object.entries(value).flatMap(([subject, draft]): [string, Draft][] => {
    if (!isRecord(draft) || typeof draft.text !== 'string') return [];
    const involved = Array.isArray(draft.involved) ? draft.involved : [];
    return [
      [
        subject,
        {
          text: draft.text.slice(0, MAX_LENGTH.text),
          involved: involved.filter((name) => typeof name === 'string'),
        },
      ],
    ];
  });
  return Object.fromEntries(drafts);
}

function read(member: string): Drafts {
  try {
    return readStored<Drafts>(sessionStorage.getItem(keyOf(member)), {}, parseDrafts);
  } catch {
    return {};
  }
}

function keep(member: string, drafts: Drafts) {
  try {
    if (Object.keys(drafts).length) sessionStorage.setItem(keyOf(member), JSON.stringify(drafts));
    else sessionStorage.removeItem(keyOf(member));
  } catch {
    // A storage that is full or refused: lost with the page, as it would be anyway.
  }
}

/** Everyone's, for whoever signs out by choice. */
export function forgetDrafts() {
  try {
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith(keyOf(''))) sessionStorage.removeItem(key);
  } catch {
    // Nothing was kept.
  }
}

/** A member's drafts, and changing one: an empty one is dropped. */
export function useDrafts(member: string) {
  const [drafts, setDrafts] = useState(() => read(member));
  /** The last ones: one that was saved is dropped when the answer comes, and more was typed by then. */
  const latest = useRef(drafts);
  const set = (subject: string, draft: Draft) => {
    const others = Object.entries(latest.current).filter(([about]) => about !== subject);
    const next = Object.fromEntries(isEmpty(draft) ? others : [...others, [subject, draft]]);
    latest.current = next;
    keep(member, next);
    setDrafts(next);
  };
  return [drafts, set] as const;
}
