import { useEffect, useRef } from 'react';
import { useI18n } from '../i18n/context';
import { again } from '../load/again';
import { titleOf, type Result } from '../store/select';
import { useGame } from '../store/store';
import { sharePicture } from '../ui/share';
import { toast } from '../ui/toast';

const picturePart = again(() => import('../ui/picture'), 'drawPicture');

/** Shares the results as a picture, made here on the device: names and marks, no predictions. */
export function ShareResults({ results, headline }: { results: Result[]; headline: string }) {
  const s = useGame();
  const { t } = useI18n();
  const picture = {
    results,
    headline,
    title: titleOf(s, t),
    brand: t.brand,
    shout: t.bingoShout,
    dir: t.dir,
  };
  // Drawn before it is asked for: a phone opens its sharing only right after the tap.
  const drawn = useRef<Promise<Blob> | null>(null);
  const draw = () => picturePart().then(({ drawPicture }) => drawPicture(picture));
  const look = JSON.stringify(picture);
  useEffect(() => {
    drawn.current = draw();
    drawn.current.catch(() => {
      // Tried again on the tap.
      drawn.current = null;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `look` is all that `draw` reads
  }, [look]);
  const share = async () => {
    try {
      const how = await sharePicture(await (drawn.current ?? draw()), 'bingo.png');
      if (how === 'saved') toast(t.pictureSaved);
    } catch {
      toast(t.pictureFailed);
    }
  };
  return (
    <button type="button" className="go" data-act="share" onClick={() => void share()}>
      {t.shareResults}
    </button>
  );
}
