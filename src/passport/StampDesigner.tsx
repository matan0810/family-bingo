import './design.css';
import { useState } from 'react';
import { STAMPS } from '../../shared/game/stamps';
import { useI18n } from '../i18n/context';
import { backFromHere } from '../router/route';
import { useView } from '../server/group';
import { setStamp } from '../server/manage';
import { useTheme } from '../theme/theme';
import { toast } from '../ui/toast';
import { Border } from './Border';
import { pathOf } from './draw';
import { FACES } from './faces';
import { inkColor } from './inks';
import { PageArt } from './PageArt';
import { PickActions, Picks } from './Picks';
import { outline } from './shapes';
import { Stamp } from './Stamp';

/** The stamp this game leaves in its players' passports: chosen for all of them, or left to chance. */
export function StampDesigner() {
  const { t } = useI18n();
  const { dark } = useTheme();
  const view = useView();
  const [next, setNext] = useState(view?.stamp);
  const [busy, setBusy] = useState(false);
  // One moment for the whole visit, so that the stamp is not worn anew with every choice.
  const [now] = useState(() => view?.history[0]?.at ?? Date.now());
  if (!view || !next) return null;
  const { shape, ink, font, border } = STAMPS.lists;
  const words = t.stamp;
  const save = async () => {
    const done = backFromHere('settings');
    setBusy(true);
    const kept = await setStamp(next);
    setBusy(false);
    if (!kept) return;
    toast(t.saved);
    done();
  };
  return (
    <div className="designing">
      <div className="shown">
        <PageArt scene="sea" dark={dark} bare />
        <Stamp
          design={next}
          print={{ title: view.title, symbols: view.symbols, at: now, place: 1, won: true }}
        />
      </div>
      <div className="choosing">
        <p className="muted">{words.note}</p>
        <Picks
          name="shape"
          label={words.shape}
          options={shape}
          value={next.shape}
          names={words.shapes}
          draw={(one) => (
            <svg viewBox="0 0 200 200">
              <path
                d={pathOf(outline(one, 4), true)}
                fill="none"
                stroke="currentColor"
                strokeWidth="9"
              />
            </svg>
          )}
          onPick={(one) => setNext({ ...next, shape: one })}
        />
        <Picks
          name="ink"
          label={words.ink}
          options={ink}
          value={next.ink}
          names={words.inks}
          draw={(one) => <i className="dot" style={{ background: inkColor(one) }} />}
          onPick={(one) => setNext({ ...next, ink: one })}
        />
        <Picks
          name="font"
          label={words.font}
          options={font}
          value={next.font}
          names={words.fonts}
          written={words.letters}
          draw={(one) => {
            const { family, weight, scale } = FACES[one];
            return (
              <span
                style={{
                  fontFamily: `'${family}', var(--font)`,
                  fontWeight: weight,
                  fontSize: `${scale}em`,
                }}
              >
                {words.letters}
              </span>
            );
          }}
          onPick={(one) => setNext({ ...next, font: one })}
        />
        <Picks
          name="border"
          label={words.border}
          options={border}
          value={next.border}
          names={words.borders}
          draw={(one) => (
            // A quarter of it, large enough to tell a line from another.
            <svg viewBox="100 -4 104 104">
              <Border shape="circle" border={one} />
            </svg>
          )}
          onPick={(one) => setNext({ ...next, border: one })}
        />
        <PickActions
          surprise={() => setNext(STAMPS.random())}
          save={() => void save()}
          disabled={busy || STAMPS.write(next) === STAMPS.write(view.stamp)}
          words={{ surprise: t.passport.design.surprise, save: t.save }}
        />
      </div>
    </div>
  );
}
