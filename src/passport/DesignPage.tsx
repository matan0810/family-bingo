import { useState } from 'react';
import { PASSPORTS, type PassportDesign } from '../../shared/passport';
import { useSending } from '../hooks/sending';
import { useI18n } from '../i18n/context';
import { keepAndLeave } from '../ui/keep';
import { Cover } from './Cover';
import { foilOf, LEATHER } from './covers';
import { saveDesign } from './design';
import { Emblem } from './Emblem';
import { PageArt } from './PageArt';
import { PickActions, Picks } from './Picks';

interface Props {
  design: PassportDesign;
  dark: boolean;
}
/** How my passport looks: its cover, and the land on its pages. */
export function DesignPage({ design, dark }: Props) {
  const { t } = useI18n();
  const [next, setNext] = useState(design);
  const { busy, run } = useSending();
  const words = t.passport.design;
  const { cover, foil, emblem, scene } = PASSPORTS.lists;
  return (
    <div className="designing" id="designing">
      <div className="shown">
        <Cover design={next} />
        <PageArt scene={next.scene} dark={dark} />
      </div>
      <div className="choosing">
        <Picks
          name="cover"
          label={words.cover}
          options={cover}
          value={next.cover}
          names={words.covers}
          draw={(one) => <i className="dot" style={{ background: LEATHER[one] }} />}
          onPick={(one) => setNext({ ...next, cover: one })}
        />
        <Picks
          name="foil"
          label={words.foil}
          options={foil}
          value={next.foil}
          names={words.foils}
          draw={(one) => (
            <i
              className="dot"
              style={{
                background: `linear-gradient(135deg, ${foilOf({ foil: one, cover: 'navy' }).join()})`,
              }}
            />
          )}
          onPick={(one) => setNext({ ...next, foil: one })}
        />
        <Picks
          name="emblem"
          label={words.emblem}
          options={emblem}
          value={next.emblem}
          names={words.emblems}
          draw={(one) => (
            <svg viewBox="-76 -76 152 152" fill="none" stroke="currentColor" strokeWidth="3">
              <Emblem name={one} ink="currentColor" ground="var(--card)" />
            </svg>
          )}
          onPick={(one) => setNext({ ...next, emblem: one })}
        />
        <Picks
          name="scene"
          label={words.scene}
          options={scene}
          value={next.scene}
          names={words.scenes}
          draw={(one) => <PageArt scene={one} dark={dark} />}
          onPick={(one) => setNext({ ...next, scene: one })}
        />
        <PickActions
          surprise={() => setNext(PASSPORTS.random())}
          save={() => void run(() => keepAndLeave('passport', () => saveDesign(next)))}
          disabled={busy || PASSPORTS.write(next) === PASSPORTS.write(design)}
          words={{ surprise: words.surprise, save: t.save }}
        />
      </div>
    </div>
  );
}
