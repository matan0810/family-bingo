import { useI18n } from '../i18n/context';
import { close, open } from '../router/route';
import { AccountButton } from '../server/AccountButton';
import { emojiOf, titleOf, who } from '../store/select';
import { useGame } from '../store/store';

/** At home, the site's name and my account; in a game, the way home, its name and its settings. */
export function Header({ home }: { home: boolean }) {
  const s = useGame();
  const { t } = useI18n();
  if (home)
    return (
      <header>
        <h1>
          <img className="ball" src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" />
          <span className="word">{t.brand}</span>
        </h1>
        <AccountButton />
      </header>
    );
  return (
    <header className="in-game">
      <button type="button" className="ghost" id="home" onClick={close}>
        <span aria-hidden="true">‹</span> {t.home}
      </button>
      <div>
        <h1 className="word" id="title" dir="auto">
          {titleOf(s, t)}
        </h1>
        <div className="sub" id="phase">
          {s.live && t.phase[s.game.status]}
          {s.offline && <span className="offline"> · {t.offline}</span>}
        </div>
      </div>
      {s.me !== null && (
        <button
          type="button"
          className="ghost"
          id="who"
          aria-label={`${who(s, s.me)} ⚙️ ${t.settings}`}
          onClick={() => open('settings')}
        >
          {emojiOf(s, s.me)} ⚙️
        </button>
      )}
    </header>
  );
}
