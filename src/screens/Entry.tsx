import { GENERAL } from '../../shared/game/config';
import { subjectOf } from '../../shared/game/predictions';
import { byTime } from '../../shared/game/times';
import { without } from '../../shared/lists';
import { useI18n } from '../i18n/context';
import { colorOf, emojiOf } from '../store/select';
import { useGame } from '../store/store';
import { History } from './History';
import { PersonPredictions } from './PersonPredictions';

/** Writing predictions: a card for each person, and one for a general event, with only my own. */
export function Entry({ me }: { me: string }) {
  const s = useGame();
  const { t } = useI18n();
  const mine = s.items.filter((i) => i.author === me).sort(byTime);
  const on = (subject?: string) => mine.filter((i) => subjectOf(i) === subject);
  const others = without(s.config.players, me);
  // What I wrote about one who left stays mine, to read and to delete.
  const gone = new Set(
    mine.map(subjectOf).filter((p) => p !== undefined && p !== me && !others.includes(p)),
  );
  return (
    <>
      <section className="writing">
        <h2>{t.predictTitle}</h2>
        <div className="people" id="list">
          {[...others, ...gone].map(
            (p) =>
              p !== undefined && (
                <PersonPredictions
                  key={p}
                  subject={p}
                  name={p}
                  emoji={emojiOf(s, p)}
                  color={colorOf(s, p)}
                  items={on(p)}
                  closed={gone.has(p)}
                />
              ),
          )}
          <PersonPredictions
            subject={null}
            name={t.generalCard}
            emoji={GENERAL.emoji}
            color={GENERAL.color}
            items={on()}
          />
        </div>
      </section>
      <History />
    </>
  );
}
