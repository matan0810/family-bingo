import { useState } from 'react';
import { Dialog } from '../components/Dialog';
import { readSaved, writeSaved } from '../hooks/storage';
import { useI18n } from '../i18n/context';
import { close, replace, useRoute } from '../router/route';
import { SAVED } from '../saved';
import { PeopleTab } from '../server/PeopleTab';
import { isAdmin, titleOf } from '../store/select';
import { useGame } from '../store/store';
import { AdminTab } from './AdminTab';

const TABS = ['game', 'people'] as const;
type Tab = (typeof TABS)[number];
/** The game's settings: running it, for its admins, and who is in it. */
export function SettingsSheet({ open }: { open: boolean }) {
  const s = useGame();
  const { t } = useI18n();
  const [, named] = useRoute().parts;
  // Kept here, over the tabs: the folds open in the game's tab.
  const [folds, setFolds] = useState<ReadonlySet<string>>(new Set());

  const tabs = TABS.filter((x) => x !== 'game' || isAdmin(s, s.me));
  const wanted = named ?? readSaved(SAVED.tab);
  const tab = tabs.find((x) => x === wanted) ?? tabs[0] ?? 'people';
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
          {t.tabs[x]}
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
      title={titleOf(s, t)}
      head={tabBar}
    >
      {tab === 'game' && <AdminTab fold={fold} />}
      {tab === 'people' && <PeopleTab />}
    </Dialog>
  );
}
