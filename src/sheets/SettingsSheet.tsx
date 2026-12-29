import type { ReactNode } from 'react';
import { can, type Action, type Role } from '../../shared/capabilities';
import type { Status } from '../../shared/game/config';
import { Dialog } from '../components/Dialog';
import { again } from '../load/again';
import { later } from '../load/later';
import { Loading } from '../screens/Waiting';
import { useI18n } from '../i18n/context';
import { back, close, PAGES, useRoute, type Page } from '../router/route';
import { useView } from '../server/group';
import { LogPage } from '../server/LogPage';
import { NamePage } from '../server/NamePage';
import { PeoplePage } from '../server/PeoplePage';
import { ReportForm } from '../server/ReportForm';
import { useGame } from '../store/store';
import { CardsPage } from './CardsPage';
import { DangerPage } from './DangerPage';
import { DownloadPage } from './DownloadPage';
import { NewCardPage } from './NewCardPage';
import { PoolPage } from './PoolPage';
import { RevealPage } from './RevealPage';
import { SettingsMenu } from './SettingsMenu';

const designer = again(() => import('../passport/StampDesigner'), 'StampDesigner');
const StampDesigner = later(async () => (await designer()).StampDesigner);

const ANY: readonly Status[] = ['entry', 'rate', 'play', 'ended'];
/** Who has each page, and when. */
const NEEDS: Readonly<Record<Page, readonly [Action, readonly Status[]]>> = {
  people: ['group.read', ANY],
  name: ['group.title', ANY],
  stamp: ['group.title', ANY],
  pool: ['game.run', ['entry', 'rate']],
  cards: ['game.run', ['rate']],
  'new-card': ['settings.write', ['play']],
  reveal: ['game.run', ['rate', 'play', 'ended']],
  log: ['audit.read', ANY],
  download: ['group.read', ANY],
  report: ['group.read', ANY],
  danger: ['group.delete', ANY],
};
const has = (page: Page, role: Role, status: Status) => {
  const [action, when] = NEEDS[page];
  // Going back from a game wipes its cards, and is there for whoever runs it.
  if (page === 'danger' && status === 'play') return can(role, 'game.run');
  return can(role, action) && when.includes(status);
};

const CONTENT: Readonly<Record<Page, (status: Status) => ReactNode>> = {
  people: () => <PeoplePage />,
  name: () => <NamePage />,
  stamp: () => <StampDesigner props={{}} waiting={<Loading />} />,
  pool: () => <PoolPage />,
  cards: () => <CardsPage />,
  'new-card': () => <NewCardPage />,
  reveal: () => <RevealPage />,
  log: () => <LogPage />,
  download: () => <DownloadPage />,
  report: (status) => <ReportForm screen={status} menu="settings" />,
  danger: () => <DangerPage />,
};

/** A game's settings: a short menu, and a page for each thing. */
export function SettingsSheet({ open }: { open: boolean }) {
  const { game } = useGame();
  const { t } = useI18n();
  const view = useView();
  const [, named] = useRoute().parts;
  const role = view?.members.find((m) => m.id === view.me)?.role ?? 'member';
  const pages = PAGES.filter((page) => has(page, role, game.status));
  const page = pages.find((one) => one === named);
  return (
    <Dialog
      id="setDlg"
      className="sheet"
      open={open}
      onClose={close}
      onBack={page && (() => back('settings'))}
      title={page ? t.pages[page] : t.settings}
    >
      {page ? (
        <div id={`page-${page}`} key={page}>
          {CONTENT[page](game.status)}
        </div>
      ) : (
        <SettingsMenu pages={pages} runs={can(role, 'game.run')} />
      )}
    </Dialog>
  );
}
