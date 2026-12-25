import type { AuditEntry } from '../../shared/audit';
import type { Strings } from '../i18n/strings';
import { titleOf } from '../store/select';
import type { State } from '../store/store';
import { save } from '../ui/save';
import { gameData } from './data';
import { fileName } from './fileName';
import { sheetsOf } from './sheets';
import { xlsx } from './xlsx';

export type Kind = 'xlsx' | 'json';
const TYPES: Readonly<Record<Kind, string>> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  json: 'application/json',
};

/** Makes the file here on the device and saves it. */
export function saveData(
  kind: Kind,
  s: State,
  t: Strings,
  log?: readonly AuditEntry[],
  nameOf?: (id: string) => string | null,
) {
  const now = new Date();
  const title = titleOf(s, t);
  const data = gameData(s, title, now, log, nameOf);
  const file =
    kind === 'json' ? JSON.stringify(data, null, 2) : xlsx(sheetsOf(data, t), t.dir === 'rtl');
  // The day here, not in UTC.
  const day = now.toLocaleDateString('sv');
  save(fileName(title, day, kind), new Blob([file], { type: TYPES[kind] }));
}
