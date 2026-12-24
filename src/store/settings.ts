import { strings } from '../i18n/current';
import { toast } from '../ui/toast';
import { backend } from '@backend';

export async function freeName(p: string) {
  if (!window.confirm(strings().freeAsk(p))) return;
  if (await backend.freeName(p)) toast(strings().freed(p));
}
