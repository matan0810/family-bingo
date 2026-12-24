import { parts } from '@backend';
import { useEffect, useState } from 'react';
import { Dialog } from '../components/Dialog';
import { readSaved, writeSaved } from '../hooks/storage';
import { useI18n } from '../i18n/context';
import { close, guardLeaving, replace, useRoute } from '../router/route';
import { SAVED } from '../saved';
import { isAdmin, who } from '../store/select';
import { draftOf, isDirty, type Draft } from '../store/draft';
import { useGame, type State } from '../store/store';
import { AdminTab } from './AdminTab';
import { MyTab } from './MyTab';

const TABS = ['me', 'admin', 'game'] as const;
type Tab = (typeof TABS)[number];
/** Mine for everyone, running the game for admins, its settings for founders. */
const maySee: Record<Tab, (s: State) => boolean> = {
  me: () => true,
  admin: (s) => isAdmin(s, s.me),
  game: parts.maySeeGameTab,
};

/** One sheet for every setting, with a tab for each role. */
export function SettingsSheet({ open }: { open: boolean }) {
  const s = useGame();
  const { t } = useI18n();
  const [, named] = useRoute().parts;
  // Kept here, over the tabs: a change not saved yet, and the folds open in the admin's tab.
  const [edited, setEdited] = useState<Draft | null>(null);
  const [folds, setFolds] = useState<ReadonlySet<string>>(new Set());

  const dirty = edited !== null && isDirty(edited, s.config);
  useEffect(() => {
    if (!open) return;
    return guardLeaving(() => {
      if (dirty && !window.confirm(t.leaveAsk)) return false;
      setEdited(null);
      return true;
    });
  }, [open, dirty, t]);

  const tabs = TABS.filter((x) => maySee[x](s));
  const wanted = named ?? readSaved(SAVED.tab);
  const tab = tabs.find((x) => x === wanted) ?? 'me';
  const show = (next: Tab) => {
    writeSaved(SAVED.tab, next);
    replace(`settings/${next}`);
    document.getElementById('setDlg')?.scrollTo(0, 0);
  };
  const fold = (id: string) => ({
    id,
    open: folds.has(id),
    onToggle: (now: boolean) =>
      setFolds((all) => new Set(now ? [...all, id] : [...all].filter((x) => x !== id))),
  });

  const tabBar = tabs.length > 1 && (
    <div className="tabs" id="setTabs" role="tablist">
      {tabs.map((x) => (
        <button
          key={x}
          type="button"
          role="tab"
          data-tab={x}
          aria-selected={x === tab}
          onClick={() => show(x)}
        >
          {x === 'game' ? parts.gameTabName(t) : t.tabs[x]}
        </button>
      ))}
    </div>
  );
  return (
    <Dialog
      id="setDlg"
      className={tabBar ? 'tabbed' : undefined}
      open={open}
      onClose={close}
      title={s.me !== null && who(s, s.me)}
      head={tabBar}
    >
      {tab === 'me' && <MyTab />}
      {tab === 'admin' && <AdminTab fold={fold} />}
      {tab === 'game' && (
        <parts.GameTab draft={edited ?? draftOf(s.config)} dirty={dirty} onEdit={setEdited} />
      )}
    </Dialog>
  );
}
