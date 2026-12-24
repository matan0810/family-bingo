import { Fold } from '../components/Fold';
import { useI18n } from '../i18n/context';
import { newCard } from '../store/phases';
import { colorOf, marksOf, sizeOf, who } from '../store/select';
import { useGame } from '../store/store';
import { toast } from '../ui/toast';
import type { FoldState } from './AdminTab';

/** A founder gives one player a new card in the middle of a game. */
export function NewCards({ fold }: { fold: FoldState }) {
  const s = useGame();
  const { t } = useI18n();
  const give = async (p: string) => {
    if (await newCard(p)) toast(t.newCardDone(p));
  };
  return (
    <Fold {...fold('cards')} title={t.newCards}>
      <p className="muted">{t.newCardsNote}</p>
      <ul className="plain">
        {s.config.players
          .filter((p) => s.game.cards[p])
          .map((p) => (
            <li key={p} style={{ '--c': colorOf(s, p) }}>
              <span className="name">
                {who(s, p)}{' '}
                <small className="muted">
                  {marksOf(s, p).size}/{sizeOf(s) ** 2}
                </small>
              </span>
              <button
                type="button"
                className="ghost small"
                data-card={p}
                onClick={() => void give(p)}
              >
                {t.newCard}
              </button>
            </li>
          ))}
      </ul>
    </Fold>
  );
}
