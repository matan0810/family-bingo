import { expect } from 'vitest';
import { isRecord } from '../../shared/check';
import type { GroupView, MemberView } from '../../shared/view';
import { PLAYERS, TITLE } from '../../tests/fixtures.mjs';
import { account, call, env } from './client';

/** A group for the tests, made through the API as its people would make it. */
export interface Person {
  name: string;
  token: string;
  user: string;
  id: string;
}
export interface Family {
  id: string;
  invite: string;
  owner: Person;
  admin: Person;
  players: Person[];
  everyone: Person[];
}

export const read = async <T = GroupView>(answer: Response, status = 200): Promise<T> => {
  expect(answer.status, await answer.clone().text()).toBe(status);
  return (await answer.json()) as T;
};

/** What a refusal says: its status and its code. */
export const refusal = async (answer: Response) => {
  const body: unknown = await answer.json();
  return [answer.status, isRecord(body) ? body.code : undefined];
};

export const HOME = '10.0.0.7';
export const as = (
  person: { token: string },
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
) => call(method, path, { from: HOME, token: person.token, body, headers });

export const joinAs = (
  person: { token: string },
  group: { id: string; invite: string },
  name: string,
  claim = false,
) =>
  as(person, 'POST', `/groups/${group.id}/members`, { name, claim }, { 'X-Invite': group.invite });

export async function family(size = 4): Promise<Family> {
  const [first, ...others] = PLAYERS.slice(0, size);
  const owner = await account(first);
  const made = await read<{ invite: string; group: GroupView }>(
    await as(owner, 'POST', '/groups', { title: TITLE, name: first }),
    201,
  );
  const group = { id: made.group.id, invite: made.invite };
  const everyone: Person[] = [{ ...owner, name: first ?? '', id: made.group.me }];
  for (const name of others) {
    const person = await account(name);
    const view = await read(await joinAs(person, group, name), 201);
    everyone.push({ ...person, name, id: view.me });
  }
  const [one, two, ...players] = everyone;
  if (!one || !two) throw new Error('A family needs two');
  await read(
    await as(one, 'POST', `/groups/${group.id}/members/${two.id}/role`, { role: 'admin' }),
  );
  return { ...group, owner: one, admin: two, players, everyone };
}

export const view = async (f: Family, who: Person) => read(await as(who, 'GET', `/groups/${f.id}`));

export const memberIn = (group: GroupView, id: string): MemberView | undefined =>
  group.members.find((m) => m.id === id);

/** Adds a prediction and says its id. */
export async function predict(f: Family, author: Person, about: Person[], text: string) {
  const before = new Set((await view(f, author)).predictions.map((p) => p.id));
  const after = await read(
    await as(author, 'POST', `/groups/${f.id}/predictions`, {
      about: about.map((p) => p.id),
      text,
    }),
    201,
  );
  return after.predictions.find((p) => !before.has(p.id))?.id ?? '';
}

/** Everyone writes `each` predictions, about each of the others in turn, and one in general. */
export async function predictions(f: Family, each = 3) {
  for (const author of f.everyone) {
    const others = f.everyone.filter((p) => p !== author);
    for (let k = 0; k < each; k++) {
      const about = others[k % others.length];
      await predict(f, author, about ? [about] : [], `${author.name} says ${k}`);
    }
    await predict(f, author, [], `${author.name} says in general`);
  }
}

export const DEAL = { size: 2, win: 'full', tune: { shared: 1, stars: 1, mix: 1 } } as const;
export const move = (f: Family, who: Person, from: string, to: string) =>
  as(who, 'POST', `/groups/${f.id}/phase`, { from, to, ...(to === 'play' && { deal: DEAL }) });

/** Moves the game on through these phases, by the owner. */
export async function through(f: Family, ...phases: string[]) {
  let from = (await view(f, f.owner)).status as string;
  for (const to of phases) {
    await read(await move(f, f.owner, from, to));
    from = to;
  }
}

/** Does this at the last moment: after the next request was checked, before it is written. */
export function meanwhile(what: () => unknown) {
  const batch = env.DB.batch;
  env.DB.batch = async (statements) => {
    env.DB.batch = batch;
    await what();
    return batch(statements);
  };
}

export const count = (table: string): number =>
  Number(env.DB.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()?.n);
