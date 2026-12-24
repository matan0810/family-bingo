import { MINI } from '../config';
import { useI18n } from '../i18n/context';

/** A little card that marks its diagonal, for the welcome screens. */
export function MiniCard() {
  const { t } = useI18n();
  return (
    <div className="mini" aria-hidden="true">
      {MINI.map((emoji, k) =>
        k % 4 ? (
          <span key={emoji}>{emoji}</span>
        ) : (
          <span key={emoji} className="hit" style={{ '--d': k / 4 }}>
            {emoji}
          </span>
        ),
      )}
      <b className="yay">{t.bingoShout}</b>
    </div>
  );
}
