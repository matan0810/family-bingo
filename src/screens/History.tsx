import { useI18n } from '../i18n/context';
import { useGame } from '../store/store';
import { PastGameRow } from './PastGameRow';

export function History() {
  const { pastGames } = useGame();
  const { t } = useI18n();
  if (!pastGames.length) return null;
  return (
    <section id="histBox">
      <h2>{t.history}</h2>
      <ul id="hist">
        {pastGames.map((game) => (
          <PastGameRow key={game.id} game={game} />
        ))}
      </ul>
    </section>
  );
}
