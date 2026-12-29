import type { ReactNode } from 'react';
import { Dialog } from '../components/Dialog';
import { Loading } from '../components/Loading';
import { useAnswer } from '../hooks/answer';
import { useI18n } from '../i18n/context';
import type { Strings } from '../i18n/strings';
import { again } from '../load/again';
import { later } from '../load/later';
import { back, close, useRoute } from '../router/route';
import { AccountMenu } from './AccountMenu';
import { FirstLookPage } from './FirstLookPage';
import { fetchMe } from './me';
import type { Me } from './read';
import { ReportForm } from './ReportForm';

/** Of the site's admin alone, so nobody else downloads it. */
const admin = again(() => import('./admin/AdminPage'), 'AdminPage');
const AdminPage = later(async () => (await admin()).AdminPage);

/** The pages the menu leads to. */
const PAGES: Readonly<
  Record<
    string,
    { title: (t: Strings) => string; content: (me: ReturnType<typeof useAnswer<Me>>) => ReactNode }
  >
> = {
  admin: {
    title: (t) => t.admin.title,
    content: (me) => <AdminPage props={me} waiting={<Loading />} />,
  },
  report: {
    title: (t) => t.pages.report,
    content: () => <ReportForm screen="home" menu="account" />,
  },
  emoji: { title: (t) => t.firstLook, content: () => <FirstLookPage /> },
};

/** What is mine in every game: a short menu, and a page for each thing. */
export function AccountDialog({ open }: { open: boolean }) {
  const { t } = useI18n();
  const [, named = ''] = useRoute().parts;
  const me = useAnswer(fetchMe, { wanted: open });
  const page = Object.hasOwn(PAGES, named) ? PAGES[named] : undefined;
  return (
    <Dialog
      id="accountDlg"
      className="sheet"
      open={open}
      onClose={close}
      onBack={page && (() => back('account'))}
      title={page ? page.title(t) : t.group.account}
    >
      {page ? page.content(me) : <AccountMenu admin={me.body?.admin ?? false} />}
    </Dialog>
  );
}
