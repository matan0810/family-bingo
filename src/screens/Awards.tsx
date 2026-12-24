import type { endStats } from '../../shared/game/logic';
import type { Item } from '../../shared/game/types';
import { useI18n } from '../i18n/context';
import { emojiOf, shownText, who, whoName } from '../store/select';
import { useGame } from '../store/store';

interface Award {
  emoji: string;
  title: string;
  note: string;
  item?: Item;
}

export function Awards({ summary }: { summary: ReturnType<typeof endStats> }) {
  const s = useGame();
  const { t } = useI18n();
  const { fastest, crowd, predictable, missed } = summary;
  const awards: Award[] = [];
  if (fastest)
    awards.push({
      emoji: '⚡',
      title: t.fastest,
      item: fastest.item,
      note: t.fastestNote(who(s, fastest.player), fastest.mins),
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
      note: t.predictableNote(predictable.n, who(s, predictable.p)),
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
      {awards.map(({ emoji, title, item, note }) => (
        <li key={emoji} className="award">
          <span className="ae">{emoji}</span>
          <span className="t">
            <b>{title}</b>
            {item && (
              <>
                <br />
                <bdi>{shownText(s, item, t)}</bdi>{' '}
                <span className="muted">({whoName(item, t)})</span>
              </>
            )}
            <br />
            <span className="muted">{note}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
