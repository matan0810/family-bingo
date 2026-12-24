import { Avatar } from '../components/Avatar';
import { Fold } from '../components/Fold';
import { PredictionRow } from '../components/PredictionRow';
import { ScoreRow } from '../components/ScoreRow';
import { dayAndTime } from '../game/format';
import { useI18n } from '../i18n/context';
import { summaryOf } from '../store/phases';
import { emojiOf, shownText, who } from '../store/select';
import { useGame } from '../store/store';
import { useTexts } from '../store/texts';
import { Awards } from './Awards';

/** The end of the game: the prophets, the awards, who wrote what, and the trip's journal. */
export function Summary() {
  const s = useGame();
  const { t } = useI18n();
  const summary = summaryOf(s);
  const { prophets, reveal, journal } = summary;
  const top = Math.max(1, prophets[0]?.n ?? 0);
  useTexts(reveal.map((r) => r.item));
  return (
    <>
      <h2>{t.prophets}</h2>
      <p className="muted">{t.prophetsNote}</p>
      <ul className="score" id="prophets">
        {prophets.map((r) => (
          <ScoreRow key={r.p} player={r.p} place={r.place} part={r.n / top} number={r.n} />
        ))}
      </ul>
      <h2>{t.awards}</h2>
      <Awards summary={summary} />
      <Fold className="mine" title={t.reveal}>
        <ul id="reveal">
          {reveal.map(({ item, by }) => (
            <PredictionRow key={item.id} item={item}>
              <br />
              <span className="muted">
                ✍️ {who(s, item.author)} ·{' '}
                {by.length ? `✅ ${by.map((p) => emojiOf(s, p)).join('')}` : t.didNotHappen}
              </span>
            </PredictionRow>
          ))}
        </ul>
      </Fold>
      <Fold className="mine" title={t.journal}>
        <ul className="journal" id="journal">
          {!journal.length && <li className="empty">{t.emptyJournal}</li>}
          {journal.map(({ item, player, at }) => (
            <li key={`${item.id} ${player}`}>
              <span className="muted jt">{dayAndTime(at, t.locale, t.now)}</span>
              <Avatar player={player} />
              <span className="t" dir="auto">
                {shownText(s, item, t)}
              </span>
            </li>
          ))}
        </ul>
      </Fold>
    </>
  );
}
