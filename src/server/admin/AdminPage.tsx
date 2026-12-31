import './admin.css';
import { Fold } from '../../components/Fold';
import { Loading } from '../../components/Loading';
import { useAnswer } from '../../hooks/answer';
import { useI18n } from '../../i18n/context';
import type { Me } from '../read';
import { Refused } from '../Refused';
import { fetchSite } from './actions';
import { DeviceErrors } from './DeviceErrors';
import { FindPerson } from './FindPerson';
import { MessageForm } from './MessageForm';
import { Reports } from './Reports';
import { SiteHealth } from './SiteHealth';
import { SiteLog } from './SiteLog';
import { SiteNumbers } from './SiteNumbers';
import { Stops } from './Stops';

type Props = Pick<ReturnType<typeof useAnswer<Me>>, 'body' | 'why' | 'again'>;
/** The site as a whole, for its admin; to anybody else, the code that `ADMIN_USERS` takes. */
export function AdminPage({ body: me, why, again }: Props) {
  const { t } = useI18n();
  if (!me) return why ? <Refused why={why} again={again} /> : <Loading />;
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
  const { body: site, why, again, set } = useAnswer(fetchSite);
  return (
    <div className="site">
      {!site && !why && <Loading />}
      {why && <Refused why={why} again={again} />}
      {site && (
        <>
          <SiteNumbers totals={site.totals} uses={site.uses} />
          <Reports reports={site.reports} onChange={set} />
          <MessageForm now={site.message} onChange={set} />
          <SiteHealth health={site.health} />
          <DeviceErrors errors={site.errors} onChange={set} />
          <SiteLog log={site.log} />
          <Stops stopped={site.stopped} onChange={set} />
        </>
      )}
      <Fold id="findPerson" title={t.admin.findTitle}>
        <FindPerson onDeleted={again} />
      </Fold>
    </div>
  );
}
