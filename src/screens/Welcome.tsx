import { useEffect } from 'react';
import { MINI } from '../config';
import { useI18n } from '../i18n/context';
import { close, useRoute } from '../router/route';
import { colorOf, emojiOf, titleOf } from '../store/select';
import { getState, setWelcomed, useGame } from '../store/store';
import { confetti } from '../ui/confetti';

/** When the little card has marked its diagonal. */
const BINGO_MS = 2400;

/** Right after the family code, and again from the logo. */
export function Welcome() {
  const s = useGame();
  const { t } = useI18n();
  const byAddress = useRoute().parts[0] === 'welcome';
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
  const start = () => {
    setWelcomed();
    if (byAddress) close();
  };
  return (
    <section className="welcome">
      <div className="fam" aria-hidden="true">
        {s.config.players.map((p, k) => (
          <span key={p} style={{ '--k': k }}>
            {emojiOf(s, p)}
          </span>
        ))}
      </div>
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
      <h1 className="wtitle" dir="auto">
        {titleOf(s, t)}
      </h1>
      <p className="wsub">
        {t.welcomeGuess}
        <br />
        {t.welcomeMark}
      </p>
      <button type="button" className="go" data-act="start" onClick={start}>
        {t.letsGo}
      </button>
    </section>
  );
}
