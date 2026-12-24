import { useState } from 'react';
import { Dialog } from '../components/Dialog';
import { readSaved, writeSaved } from '../hooks/storage';
import { useI18n } from '../i18n/context';
import { close, replace, useRoute } from '../router/route';
import { SAVED } from '../saved';
import { GroupTab } from '../server/GroupTab';
import { isAdmin, who } from '../store/select';
import { useGame } from '../store/store';
import { AdminTab } from './AdminTab';
import { MyTab } from './MyTab';

const TABS = ['me', 'admin', 'game'] as const;
type Tab = (typeof TABS)[number];
/** One sheet for every setting, with a tab for each role. */
export function SettingsSheet({ open }: { open: boolean }) {
  const s = useGame();
  const { t } = useI18n();
  const [, named] = useRoute().parts;
  // Kept here, over the tabs: the folds open in the admin's tab.
  const [folds, setFolds] = useState<ReadonlySet<string>>(new Set());

  const tabs = TABS.filter((x) => x !== 'admin' || isAdmin(s, s.me));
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
      title={s.me !== null && who(s, s.me)}
      head={tabBar}
    >
      {tab === 'me' && <MyTab />}
      {tab === 'admin' && <AdminTab fold={fold} />}
      {tab === 'game' && <GroupTab />}
    </Dialog>
  );
}
