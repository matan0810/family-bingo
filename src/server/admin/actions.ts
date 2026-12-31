/** What the site's admin does, each told how it went. */
import {
  parseAdminOverview,
  readFoundPeople,
  type FoundPerson,
  type Stop,
} from '../../../shared/admin';
import type { MESSAGE_DAYS } from '../../../shared/site';
import { strings } from '../../i18n/current';
import { ask } from '../../ui/ask';
import { toast } from '../../ui/toast';
import { call, callFor } from '../api';
import { showNews } from '../news';
import { checked } from '../read';
import { accepted } from '../refused';

/** Read here and not in read.ts, so that nobody else downloads the admin's readers. */
const readPeople = checked(readFoundPeople);

/** The site after `method`, its message shown at the top of the site too. */
async function site(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown) {
  const answer = await callFor(parseAdminOverview, method, path, { body });
  if (answer.ok) showNews(answer.body.message);
  return answer;
}
/** The same for a change: undefined when it was refused, and then it said why. */
async function changed(method: 'POST' | 'DELETE', path: string, body?: unknown) {
  const answer = await site(method, path, body);
  return accepted(answer) ? answer.body : undefined;
}

export const fetchSite = () => site('GET', '/admin');

export async function putUpMessage(message: {
  he: string;
  en?: string;
  days: (typeof MESSAGE_DAYS)[number];
}) {
  const now = await changed('POST', '/admin/message', message);
  if (now) toast(strings().admin.messageUp);
  return now;
}

export async function takeDownMessage() {
  const now = await changed('DELETE', '/admin/message');
  if (now) toast(strings().admin.messageDown);
  return now;
}

/** A problem that was handled is deleted for good. */
export async function finishReport(id: number) {
  const { admin } = strings();
  if (!(await ask({ text: admin.reportDoneAsk, yes: admin.reportDoneYes, danger: true }))) return;
  return changed('DELETE', `/admin/reports/${id}`);
}

/** An error that was handled goes; met again, it comes back. */
export const finishError = (id: number) => changed('DELETE', `/admin/errors/${id}`);

/** Stops one thing for everyone, which is asked about first, or allows it again. */
export async function setStop(what: Stop, stop: boolean) {
  const { text, stop: yes } = strings().admin.stops[what];
  if (stop && !(await ask({ text, yes, danger: true }))) return;
  return changed('POST', '/admin/stops', { what, stop });
}

/** Undefined when there was no answer, and then it said why. */
export async function findPeople(title: string, name: string): Promise<FoundPerson[] | undefined> {
  const answer = await callFor(readPeople, 'POST', '/admin/people', { body: { title, name } });
  return accepted(answer) ? answer.body : undefined;
}

/** For good and at once, so the name is typed; whether it was done. */
export async function deletePerson(id: string, name: string): Promise<boolean> {
  const { admin } = strings();
  if (!(await ask({ text: admin.ask(name), yes: admin.delete, danger: true, word: name })))
    return false;
  const answer = await call('DELETE', `/admin/people/${id}`, { body: { name } });
  if (!accepted(answer)) return false;
  toast(admin.deleted);
  return true;
}
