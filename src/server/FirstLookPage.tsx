import { EmojiForm } from '../components/EmojiForm';
import { useI18n } from '../i18n/context';
import { back } from '../router/route';
import { saveFirstLook, useFirstLook } from './firstLook';

/** The emoji I start games with. */
export function FirstLookPage() {
  const { t } = useI18n();
  const emoji = useFirstLook();
  return (
    <>
      <p className="muted">{t.firstLookNote}</p>
      <EmojiForm
        mine={emoji}
        optional
        onSave={(next) => {
          saveFirstLook(next);
          back('account');
          return true;
        }}
      />
    </>
  );
}
