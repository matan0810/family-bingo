import { strings } from '../i18n/current';
import { backFromHere } from '../router/route';
import { toast } from './toast';

/** Saves a page of a menu, says so, and goes back to the menu unless the page was left meanwhile. */
export async function keepAndLeave(
  menu: Parameters<typeof backFromHere>[0],
  save: () => Promise<boolean>,
) {
  const leave = backFromHere(menu);
  if (!(await save())) return;
  toast(strings().saved);
  leave();
}
