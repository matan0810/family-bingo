import type { endStats } from '../../shared/game/ending';
import { winnersOf } from '../../shared/game/places';
import type { Item } from '../../shared/game/types';
import { Avatar } from '../components/Avatar';
import { useI18n } from '../i18n/context';
import { emojiOf, shownText, whoName } from '../store/select';
import { useGame } from '../store/store';

interface Award {
  emoji: string;
  title: string;
  note: string;
  item?: Item;
  player?: string;
}

export function Awards({ summary }: { summary: ReturnType<typeof endStats> }) {
  const s = useGame();
  const { t } = useI18n();
  const { prophets, fastest, crowd, predictable, missed } = summary;
  const awards: Award[] = [];
  if (fastest)
    awards.push({
      emoji: '⚡',
      title: t.fastest,
      item: fastest.item,
      note: t.fastestNote(fastest.player, fastest.mins),
      player: fastest.player,
    });
  const seers = winnersOf(prophets);
  if (seers[0])
    awards.push({
      emoji: '🔮',
      title: t.seer,
      note: t.seerNote(seers.map((r) => r.p).join(', '), seers[0].n),
      ...(seers.length === 1 && { player: seers[0].p }),
    });
  if (crowd)
    awards.push({
      emoji: '🤝',
      title: t.crowd,
      item: crowd.item,
      note: t.crowdNote(crowd.by.length, crowd.by.map((p) => emojiOf(s, p)).join('')),
    });
  if (predictable)
    awards.push({
      emoji: '🎯',
      title: t.predictable,
      note: t.predictableNote(predictable.n, predictable.p),
      player: predictable.p,
    });
  if (missed)
    awards.push({
      emoji: '💤',
      title: t.missed,
      item: missed.item,
      note: t.missedNote(missed.stars.toFixed(1)),
    });
  return (
    <ul id="awards">
      {!awards.length && <li className="empty">{t.noAwards}</li>}
      {awards.map(({ emoji, title, item, note, player }) => (
        <li key={emoji} className="award">
          <span className="ae">{emoji}</span>
          <span className="t">
            <b>{title}</b>
            {item && (
              <>
                <br />
                <bdi>{shownText(item, t)}</bdi> <span className="muted">({whoName(item, t)})</span>
              </>
            )}
            <br />
            <span className="muted">{note}</span>
          </span>
          {player !== undefined && <Avatar player={player} />}
        </li>
      ))}
    </ul>
  );
}
