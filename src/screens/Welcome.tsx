import { useEffect } from 'react';
import { MiniCard } from '../components/MiniCard';
import { useI18n } from '../i18n/context';
import { close } from '../router/route';
import { colorOf, emojiOf, titleOf } from '../store/select';
import { getState, useGame } from '../store/store';
import { confetti } from '../ui/confetti';

/** When the little card has marked its diagonal. */
const BINGO_MS = 2400;

/** The game's front page, from the logo. */
export function Welcome() {
  const s = useGame();
  const { t } = useI18n();
  useEffect(() => {
    const timer = setTimeout(() => {
      const now = getState();
      confetti(
        90,
        now.config.players.map((p) => colorOf(now, p)),
      );
    }, BINGO_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <section className="welcome">
      <div className="fam" aria-hidden="true">
        {s.config.players.map((p, k) => (
          <span key={p} style={{ '--k': k }}>
            {emojiOf(s, p)}
          </span>
        ))}
      </div>
      <MiniCard />
      <h1 className="wtitle" dir="auto">
        {titleOf(s, t)}
      </h1>
      <p className="wsub">
        {t.welcomeGuess}
        <br />
        {t.welcomeMark}
      </p>
      <button type="button" className="go" data-act="start" onClick={close}>
        {t.letsGo}
      </button>
    </section>
  );
}
