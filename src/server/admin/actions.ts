/** What the site's admin does, each told how it went. */
import {
  parseAdminOverview,
  readFoundPeople,
  type AdminOverview,
  type FoundPerson,
} from '../../../shared/admin';
import type { MESSAGE_DAYS } from '../../../shared/site';
import { strings } from '../../i18n/current';
import { ask } from '../../ui/ask';
import { toast } from '../../ui/toast';
import { call, type Answer } from '../api';
import { refusalText } from '../group';
import { showNews } from '../news';
import { safely } from '../read';

const refused = (answer: Answer) => toast(refusalText(answer.ok ? 'failed' : answer.why));

/** Read here and not in read.ts, so that nobody else downloads the admin's readers. */
const readPeople = safely(readFoundPeople);

/** What the server answers with, shown at the top of the site too; undefined when it did not. */
function take(answer: Answer): AdminOverview | undefined {
  const site = answer.ok ? parseAdminOverview(answer.body) : undefined;
  if (site) showNews(site.message);
  else refused(answer);
  return site;
}

export const fetchSite = async () => take(await call('GET', '/admin'));

export async function putUpMessage(message: {
  he: string;
  en?: string;
  days: (typeof MESSAGE_DAYS)[number];
}) {
  const site = take(await call('POST', '/admin/message', { body: message }));
  if (site) toast(strings().admin.messageUp);
  return site;
}

export async function takeDownMessage() {
  const site = take(await call('DELETE', '/admin/message'));
  if (site) toast(strings().admin.messageDown);
  return site;
}

/** A problem that was handled is deleted for good. */
export async function finishReport(id: number) {
  const { admin } = strings();
  if (!(await ask({ text: admin.reportDoneAsk, yes: admin.reportDoneYes, danger: true }))) return;
  return take(await call('DELETE', `/admin/reports/${id}`));
}

/** Undefined when there was no answer, and then it said why. */
export async function findPeople(title: string, name: string): Promise<FoundPerson[] | undefined> {
  const answer = await call('POST', '/admin/people', { body: { title, name } });
  const people = answer.ok ? readPeople(answer.body) : undefined;
  if (!people) refused(answer);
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
