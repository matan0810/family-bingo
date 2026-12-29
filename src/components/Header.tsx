import { useI18n } from '../i18n/context';
import { close, open } from '../router/route';
import { HomeCorner } from '../server/HomeCorner';
import { emojiOf, titleOf, who } from '../store/select';
import { useGame } from '../store/store';

interface Props {
  home: boolean;
  /** Opening a new game, over the home screen. */
  making: boolean;
}

/** At home, the site's name, my passport and the settings; in a game, the way home, its name and its settings. */
export function Header({ home, making }: Props) {
  const s = useGame();
  const { t } = useI18n();
  const wayHome = (
    <button type="button" className="ghost" id="home" onClick={close}>
      <span aria-hidden="true">‹</span> {t.home}
    </button>
  );
  if (making) return <header>{wayHome}</header>;
  if (home)
    return (
      <header>
        <h1>
          <img className="ball" src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" />
          <span className="word">{t.brand}</span>
        </h1>
        <HomeCorner />
      </header>
    );
  return (
    <header className="in-game">
      {wayHome}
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
        <span className="corner">
          <button
            type="button"
            className="ghost"
            id="me"
            aria-label={who(s, s.me)}
            onClick={() => open('me')}
          >
            {emojiOf(s, s.me)}
          </button>
          <button
            type="button"
            className="ghost"
            id="gear"
            aria-label={t.settings}
            onClick={() => open('settings')}
          >
            ⚙️
          </button>
        </span>
      )}
    </header>
  );
}
