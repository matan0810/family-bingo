import type { Result } from '../store/select';
import { useI18n } from '../i18n/context';
import { Board } from './Board';

/** A card in large, with whose it is over it and a sticker for a bingo. */
export function Winner({ result }: { result: Result }) {
  const { t } = useI18n();
  return (
    <div className="wcard">
      <Board result={result} />
      <span className="av" style={{ '--c': result.color }}>
        {result.emoji}
      </span>
      {result.bingo && (
        <b className="shout" aria-hidden="true">
          {t.bingoShout}
        </b>
      )}
    </div>
  );
}
