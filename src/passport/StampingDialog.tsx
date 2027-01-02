import './passport.css';
import './stamping.css';
import { useEffect } from 'react';
import { Dialog } from '../components/Dialog';
import { useI18n } from '../i18n/context';
import { goHome, useView } from '../server/group';
import { open as openPath } from '../router/route';
import type { Result } from '../store/select';
import { useTheme } from '../theme/theme';
import { LEATHER } from './covers';
import { fetchDesign, useDesign } from './design';
import { inkColor } from './inks';
import { Page } from './Page';
import { Stamp } from './Stamp';
import { tiltOf } from './stamps';
import { WoodenStamp } from './WoodenStamp';

interface Props {
  open: boolean;
  /** Mine, in the game that has just ended. */
  result: Result;
  onClose: () => void;
}
/** Once the results are uncovered: the game's stamp comes down on my passport. */
export function StampingDialog({ open, result, onClose }: Props) {
  const { t } = useI18n();
  const { dark } = useTheme();
  const view = useView();
  const design = useDesign();
  useEffect(() => {
    void fetchDesign();
  }, []);
  const game = view?.history.toSorted((a, b) => b.at - a.at)[0];
  if (!view || !game) return null;
  const { place, n } = result;
  return (
    <Dialog id="stamping" className="whole" open={open} onClose={onClose} title={game.title}>
      <div className="desk">
        <div className="book" style={{ '--leather': LEATHER[design?.cover ?? 'burgundy'] }}>
          <div className="slot" data-board="true">
            <Page scene={design?.scene ?? 'sea'} dark={dark} bound="start" bare>
              <div className="stamps" data-n="1">
                <div className="print" style={{ '--tilt': tiltOf(game.at) }}>
                  <Stamp
                    design={view.stamp}
                    print={{
                      title: game.title,
                      symbols: view.symbols,
                      at: game.at,
                      place,
                      won: place === 1 && n > 0,
                    }}
                  />
                </div>
              </div>
            </Page>
          </div>
          <WoodenStamp color={inkColor(view.stamp.ink)} />
        </div>
      </div>
      <p className="stamped" role="status">
        {t.stamp.mine}
      </p>
      <div className="below">
        <button
          type="button"
          className="go"
          data-act="to-passport"
          onClick={() => {
            onClose();
            goHome();
            openPath('passport/stamps');
          }}
        >
          {t.stamp.toPassport}
        </button>
        <button type="button" data-act="to-results" onClick={onClose}>
          {t.stamp.toResults}
        </button>
      </div>
    </Dialog>
  );
}
