import './admin.css';
import { useEffect, useState } from 'react';
import type { AdminOverview } from '../../../shared/admin';
import { Fold } from '../../components/Fold';
import { Loading } from '../../components/Loading';
import { useI18n } from '../../i18n/context';
import type { Me } from '../read';
import { fetchSite } from './actions';
import { FindPerson } from './FindPerson';
import { MessageForm } from './MessageForm';
import { Reports } from './Reports';
import { SiteHealth } from './SiteHealth';
import { SiteLog } from './SiteLog';
import { SiteNumbers } from './SiteNumbers';

/** The site as a whole, for its admin; to anybody else, the code that `ADMIN_USERS` takes. */
export function AdminPage({ me }: { me: Me | null }) {
  const { t } = useI18n();
  if (!me) return <Loading />;
  if (me.admin) return <Site />;
  return (
    <>
      <p className="muted">{t.admin.notYou}</p>
      <label className="label" htmlFor="accountCode">
        {t.admin.code}
      </label>
      <input
        className="field"
        id="accountCode"
        readOnly
        dir="ltr"
        value={me.code}
        onFocus={(e) => e.target.select()}
      />
    </>
  );
}

function Site() {
  const { t } = useI18n();
  const [site, setSite] = useState<AdminOverview | 'failed' | undefined>();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let here = true;
    void fetchSite().then((next) => {
      if (here) setSite(next ?? 'failed');
    });
    return () => {
      here = false;
    };
  }, [tries]);
  return (
    <div className="site">
      {site === undefined && <Loading />}
      {site === 'failed' && (
        <button type="button" className="ghost" onClick={() => setTries((n) => n + 1)}>
          {t.group.again}
        </button>
      )}
      {typeof site === 'object' && (
        <>
          <SiteNumbers totals={site.totals} />
          <Reports reports={site.reports} onChange={setSite} />
          <MessageForm now={site.message} onChange={setSite} />
          <SiteHealth health={site.health} />
          <SiteLog log={site.log} />
        </>
      )}
      <Fold id="findPerson" title={t.admin.findTitle}>
        <FindPerson onDeleted={() => setTries((n) => n + 1)} />
      </Fold>
    </div>
  );
}
