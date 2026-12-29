/** How my passport looks: kept with the account, and here so that it opens at once and with no reception. */
import { PASSPORTS, type PassportDesign } from '../../shared/passport';
import { readSaved, readStored, writeSaved, writeStored } from '../hooks/storage';
import { createValue } from '../hooks/value';
import { SAVED } from '../saved';
import { call } from '../server/api';
import { refusalText } from '../server/group';
import { readMe } from '../server/read';
import { toast } from '../ui/toast';

/** Null until the server has told it for the first time. */
const design = createValue(
  readStored<PassportDesign | null>(readSaved(SAVED.passport), null, (value) =>
    PASSPORTS.of(value, ''),
  ),
);
export const useDesign = design.useValue;

function keep(next: PassportDesign) {
  writeStored(SAVED.passport, next);
  design.set(next);
}

export async function fetchDesign() {
  const answer = await call('GET', '/me');
  const me = answer.ok && readMe(answer.body);
  if (me) keep(me.passport);
  // With no answer and nothing kept, any will do for now: it is not kept.
  else if (!design.get()) design.set(PASSPORTS.of('', ''));
}

export async function saveDesign(next: PassportDesign): Promise<boolean> {
  const answer = await call('POST', '/me/passport', { body: next });
  if (answer.ok) keep(next);
  else toast(refusalText(answer.why));
  return answer.ok;
}

export function forgetPassport() {
  writeSaved(SAVED.passport, null);
  design.set(null);
}
