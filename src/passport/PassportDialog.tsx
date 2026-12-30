import './passport.css';
import './design.css';
import { useEffect } from 'react';
import type { GroupSummary } from '../../shared/view';
import { Loading } from '../components/Loading';
import { Dialog } from '../components/Dialog';
import { useI18n } from '../i18n/context';
import { back, close, open as openPath, useRoute } from '../router/route';
import { facesOf } from '../server/faces';
import { useFirstLook } from '../server/firstLook';
import { useAccount } from '../server/session';
import { isWaiting } from '../server/waiting';
import { useTheme } from '../theme/theme';
import { Book } from './Book';
import { Cover } from './Cover';
import { LEATHER } from './covers';
import { fetchDesign, useDesign } from './design';
import { DesignPage } from './DesignPage';
import { IdentityPage } from './IdentityPage';
import { Page } from './Page';
import { pagesOf, passportOf } from './stamps';
import { StampsPage } from './StampsPage';

interface Props {
  open: boolean;
  groups: readonly GroupSummary[];
}
/** My passport, a book over the whole screen, and the page where its look is chosen. */
export function PassportDialog({ open, groups }: Props) {
  const { t } = useI18n();
  const [, over] = useRoute().parts;
  const { dark } = useTheme();
  const design = useDesign();
  const name = useAccount()?.name ?? '';
  const chosen = useFirstLook();
  useEffect(() => {
    if (open) void fetchDesign();
  }, [open]);

  const sums = passportOf(groups, isWaiting);
  const sheets = pagesOf(sums.stamps);
  /** My emoji: the one I start games with, or the last game's. */
  const emoji =
    chosen ??
    groups.flatMap(
      ({ members, me }) => facesOf(members).find((one) => one.name === me)?.emoji ?? [],
    )[0] ??
    '🧳';
  const designing = over === 'design';
  const scene = design?.scene ?? 'sea';
  const look = { scene, dark };
  return (
    <Dialog
      id="passportDlg"
      className={designing ? 'sheet' : 'whole'}
      open={open}
      onClose={close}
      onBack={designing ? () => back('passport') : undefined}
      tool={
        design &&
        !designing && (
          <button
            type="button"
            className="styled"
            data-go="passport/design"
            onClick={() => openPath('passport/design')}
          >
            🎨 {t.passport.design.open}
          </button>
        )
      }
      title={designing ? t.passport.design.title : t.passport.title}
    >
      {!design ? (
        <Loading />
      ) : designing ? (
        <DesignPage design={design} dark={dark} />
      ) : (
        <Book
          first={over === 'stamps' ? 1 + sheets.length : 0}
          leather={LEATHER[design.cover]}
          blank={(bound) => <Page bare bound={bound} {...look} />}
          pages={[
            () => <Cover design={design} />,
            (bound) => (
              <IdentityPage name={name} emoji={emoji} sums={sums} bound={bound} {...look} />
            ),
            ...sheets.map((stamps, k) => (bound: 'start' | 'end') => (
              <StampsPage stamps={stamps} along={(k + 1) / sheets.length} bound={bound} {...look} />
            )),
          ]}
        />
      )}
    </Dialog>
  );
}
