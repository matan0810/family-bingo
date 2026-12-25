import { PlayerCounts } from '../components/PlayerCounts';
import { useI18n } from '../i18n/context';
import { nextSize, poolFor } from '../store/select';
import { useGame } from '../store/store';
import { Enough } from './Enough';

/** Whether there are predictions enough, for each board and each player. */
export function PoolPage() {
  const s = useGame();
  const { t } = useI18n();
  return (
    <>
      <Enough />
      <p className="muted">{t.poolNote(nextSize(s) ** 2)}</p>
      <PlayerCounts count={(p) => poolFor(s, p).length} />
    </>
  );
}
