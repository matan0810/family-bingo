import { useI18n } from '../i18n/context';
import { choose } from '../store/account';
import { colorOf, emojiOf } from '../store/select';
import { useGame } from '../store/store';

/** Who is playing on this device. */
export function Pick() {
  const s = useGame();
  const { t } = useI18n();
  return (
    <>
      <h2>{t.whoPlays}</h2>
      <div className="names">
        {s.config.players.map((p, k) => {
          const taken = s.claims[p] !== undefined && s.claims[p] !== s.uid;
          return (
            <button
              key={p}
              type="button"
              data-me={p}
              className={taken ? 'taken' : undefined}
              style={{ '--c': colorOf(s, p), '--k': k }}
              onClick={() => choose(p)}
            >
              <span className="e">{emojiOf(s, p)}</span>
              {p}
              {taken && <small>{t.takenIsItYou}</small>}
            </button>
          );
        })}
      </div>
    </>
  );
}
