import { useI18n } from '../i18n/context';
import { useGame } from '../store/store';

export function Loading() {
  const { t } = useI18n();
  return <p className="muted">{t.loading}</p>;
}

/** An error that leaves nothing to show. */
export function NoConnection() {
  const { failure } = useGame();
  const { t } = useI18n();
  return <p className="panel">{t.noConnection(failure ?? '')}</p>;
}
