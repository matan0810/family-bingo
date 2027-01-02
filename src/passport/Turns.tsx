import { useI18n } from '../i18n/context';

/** More spreads than this are counted, not dotted. */
const DOTS = 9;

/** The arrows that turn the pages, and where the book is open. */
export function Turns({ at, of, go }: { at: number; of: number; go: (by: number) => void }) {
  const { t } = useI18n();
  return (
    <div className="turns">
      <button type="button" aria-label={t.passport.before} data-act="before" onClick={() => go(-1)}>
        ‹
      </button>
      <span className="dots-of" data-many={of > DOTS}>
        <span className="said" role="status">
          {t.passport.pageOf(at + 1, of)}
        </span>
        {of > DOTS ? (
          <b aria-hidden="true">
            {at + 1}/{of}
          </b>
        ) : (
          Array.from({ length: of }, (_, k) => <i key={k} className={k === at ? 'on' : ''} />)
        )}
      </span>
      <button
        type="button"
        aria-label={t.passport.after}
        data-act="after"
        disabled={at === of - 1}
        onClick={() => go(1)}
      >
        ›
      </button>
    </div>
  );
}
