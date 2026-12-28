import { can } from '../../shared/capabilities';
import { ActLine } from '../components/Line';
import type { Kind } from '../download/make';
import { useI18n } from '../i18n/context';
import { again } from '../load/again';
import { getView } from '../server/group';
import { fetchLog } from '../server/manage';
import { useGame } from '../store/store';
import { toast } from '../ui/toast';

const makePart = again(() => import('../download/make'), 'saveData');

/** Taking the game home, as a spreadsheet or as JSON: for everyone, what is open to them. */
export function DownloadPage() {
  const s = useGame();
  const { t } = useI18n();
  const download = async (kind: Kind) => {
    const view = getView();
    const members = view?.members ?? [];
    const role = members.find((m) => m.id === view?.me)?.role ?? 'member';
    try {
      const [{ saveData }, log] = await Promise.all([
        makePart(),
        can(role, 'audit.read') ? fetchLog() : undefined,
      ]);
      saveData(kind, s, t, log, (id) => members.find((m) => m.id === id)?.name ?? null);
      toast(t.downloaded);
    } catch (e) {
      console.warn('download', e);
      toast(t.downloadFailed);
    }
  };
  return (
    <>
      <p className="muted">{s.game.status === 'ended' ? t.downloadAll : t.downloadNote}</p>
      <div className="lines">
        <ActLine
          name="xlsx"
          icon="📊"
          color="#22c55e"
          label={t.excel}
          note={t.excelNote}
          run={() => void download('xlsx')}
        />
        <ActLine
          name="json"
          icon="🧩"
          color="#4c9be8"
          label={t.json}
          note={t.jsonNote}
          run={() => void download('json')}
        />
      </div>
    </>
  );
}
