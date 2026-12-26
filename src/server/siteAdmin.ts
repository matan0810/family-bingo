/** The site's admin: whether this account is it, and deleting one person for good. */
import { useEffect, useState } from 'react';
import type { FoundPerson } from '../../shared/admin';
import { strings } from '../i18n/current';
import { ask } from '../ui/ask';
import { toast } from '../ui/toast';
import { call } from './api';
import { refusalText } from './group';
import { readMe, readPeople, type Me } from './read';

/** What the server says of this account, asked for while `wanted`; null until it answers. */
export function useMe(wanted: boolean): Me | null {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    if (!wanted) return;
    let here = true;
    void call('GET', '/me').then((answer) => {
      if (here) setMe((answer.ok && readMe(answer.body)) || null);
    });
    return () => {
      here = false;
    };
  }, [wanted]);
  return me;
}

/** Undefined when there was no answer, and then it said why. */
export async function findPeople(title: string, name: string): Promise<FoundPerson[] | undefined> {
  const answer = await call('POST', '/admin/people', { body: { title, name } });
  const people = answer.ok ? readPeople(answer.body) : undefined;
  if (!people) toast(refusalText(answer.ok ? 'failed' : answer.why));
  return people;
}

/** For good and at once, so the name is typed; whether it was done. */
export async function deletePerson(id: string, name: string): Promise<boolean> {
  const { admin } = strings();
  if (!(await ask({ text: admin.ask(name), yes: admin.delete, danger: true, word: name })))
    return false;
  const answer = await call('DELETE', `/admin/people/${id}`, { body: { name } });
  toast(answer.ok ? admin.deleted : refusalText(answer.why));
  return answer.ok;
}
