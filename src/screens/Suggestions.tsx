import { AboutAvatars } from '../components/AboutAvatars';
import { useI18n } from '../i18n/context';
import { acceptSuggestion, declineSuggestion } from '../store/predictions';
import { itemsById, shownText, who, whoColor, whoName } from '../store/select';
import { useGame } from '../store/store';
import { useTexts } from '../store/texts';

/** Wordings the raters suggest for my predictions: I decide. */
export function Suggestions({ me }: { me: string }) {
  const s = useGame();
  const { t } = useI18n();
  const byId = itemsById(s);
  // They come by device, so whose prediction it is is checked too.
  const mine = s.suggestionsIn.flatMap((x) => {
    const item = byId.get(x.item);
    return item?.author === me ? [{ ...x, about: item }] : [];
  });
  useTexts(mine.map((x) => x.about));
  if (!mine.length) return null;
  return (
    <section id="sugBox">
      <h2>{t.suggestionsTitle}</h2>
      <ul id="sugList">
        {mine.map((x) => (
          <li key={x.id} className="pred sugg" style={{ '--c': whoColor(s, x.about) }}>
            <span>
              <AboutAvatars item={x.about} /> <span className="who">{whoName(x.about, t)}</span> ·{' '}
              <bdi className="old">{shownText(s, x.about, t)}</bdi>
            </span>
            <span className="new">
              ✏️ <bdi>{x.text}</bdi>
            </span>
            <span className="muted">{t.suggestedBy(who(s, x.from))}</span>
            <span className="row">
              <button type="button" data-accept={x.id} onClick={() => void acceptSuggestion(x)}>
                {t.accept}
              </button>
              <button
                type="button"
                className="ghost"
                data-reject={x.id}
                onClick={() => declineSuggestion(x.id)}
              >
                {t.decline}
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
