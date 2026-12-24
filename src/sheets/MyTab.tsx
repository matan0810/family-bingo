import { Appearance } from '../components/Appearance';
import { MenuItem } from '../components/MenuItem';
import { useI18n } from '../i18n/context';
import { replace } from '../router/route';
import { Leaving } from '../server/Leaving';
import { openDialog } from '../store/store';
import { install, useCanInstall } from '../ui/install';

/** Everyone's: my emoji, how to play, the look, the language, and leaving. */
export function MyTab() {
  const { t } = useI18n();
  const canInstall = useCanInstall();
  return (
    <section className="pane menu" id="setMenu">
      <MenuItem name="look" label={t.changeEmoji} run={() => openDialog({ kind: 'look' })} />
      {canInstall && <MenuItem name="install" label={t.install} run={() => void install()} />}
      <button type="button" className="ghost" data-set="howto" onClick={() => replace('how')}>
        {t.howTitle}
      </button>
      <Appearance />
      <hr />
      <Leaving />
      <p className="muted version" id="version" dir="ltr">
        v{__APP_VERSION__}
      </p>
    </section>
  );
}
