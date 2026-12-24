import { parts } from '@backend';
import { Fold, type FoldState } from '../components/Fold';
import { useI18n } from '../i18n/context';
import { who } from '../store/select';
import { freeName } from '../store/settings';
import { useGame } from '../store/store';

/** For someone whose old phone is out of reach. */
export function StuckNames({ fold }: { fold: FoldState }) {
  const s = useGame();
  const { t } = useI18n();
  const taken = s.config.players.filter(
    (p) => s.claims[p] !== undefined && p !== s.me && parts.mayFree(s, p),
  );
  return (
    <Fold {...fold('free')} title={t.stuck}>
      <p className="muted">{t.stuckNote}</p>
      <div className="chips">
        {!taken.length && <span className="muted">{t.noneTaken}</span>}
        {taken.map((p) => (
          <button
            key={p}
            type="button"
            className="ghost"
            data-free={p}
            onClick={() => void freeName(p)}
          >
            {who(s, p)} ✕
          </button>
        ))}
      </div>
    </Fold>
  );
}
