import { useI18n } from '../i18n/context';
import { open } from '../router/route';
import { AccountButton } from '../server/AccountButton';
import { titleOf, who } from '../store/select';
import { useGame } from '../store/store';

/** The game's name (back to the welcome screen), its phase, and the settings by my name. */
export function Header({ playing }: { playing: boolean }) {
  const s = useGame();
  const { t } = useI18n();
  const title = playing || !s.me ? titleOf(s, t) : t.brand;
  return (
    <header>
      <div>
        <h1>
          <button
            type="button"
            className="logo"
            id="logo"
            title={t.toWelcome}
            onClick={() => s.live && open('welcome')}
          >
            <img className="ball" src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" />
            <span className="word" dir="auto">
              {title}
            </span>
          </button>
        </h1>
        <div className="sub" id="phase">
          {s.live && (playing || !s.me) && t.phase[s.game.status]}
          {playing && s.offline && <span className="offline"> · {t.offline}</span>}
        </div>
      </div>
      {!playing && <AccountButton />}
      {playing && s.me !== null && (
        <button
          type="button"
          className="ghost"
          id="who"
          title={t.settings}
          onClick={() => open('settings')}
        >
          {who(s, s.me)} ⚙️
        </button>
      )}
    </header>
  );
}
