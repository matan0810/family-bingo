import type { Item } from '../../shared/game/types';
import { useI18n } from '../i18n/context';
import { openEdit } from '../store/predictions';
import { shownText } from '../store/select';
import { openDialog } from '../store/store';

interface Props {
  /** Null for a general event. */
  subject: string | null;
  name: string;
  emoji: string;
  color: string;
  /** Mine about them. */
  items: readonly Item[];
  /** Nothing more can be written about them. */
  closed?: boolean;
}

/** Someone, and what I wrote about them: a tap on the head writes, on a prediction edits it. */
export function PersonPredictions({ subject, name, emoji, color, items, closed }: Props) {
  const { t } = useI18n();
  const list = new Intl.ListFormat(t.locale, { type: 'conjunction' });
  return (
    <section className="person" style={{ '--c': color }}>
      <h3>
        <button
          type="button"
          data-write={subject ?? ''}
          disabled={closed}
          aria-label={subject === null ? undefined : t.predictOn(subject)}
          onClick={() => openDialog({ kind: 'write', subject })}
        >
          <span className="av">{emoji}</span>
          <bdi>{name}</bdi>
          {!closed && <i aria-hidden="true">＋</i>}
        </button>
      </h3>
      {items.map((i) => {
        const involved = i.about.slice(1);
        return (
          <button key={i.id} type="button" data-edit={i.id} onClick={() => openEdit(i)}>
            <bdi>{shownText(i, t)}</bdi>
            {involved.length > 0 && <small>{t.alsoOn(list.format(involved))}</small>}
          </button>
        );
      })}
    </section>
  );
}
