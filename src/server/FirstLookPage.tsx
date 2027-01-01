import { EmojiForm } from '../components/EmojiForm';
import { useI18n } from '../i18n/context';
import { backFromHere } from '../router/route';
import { saveFirstLook, useFirstLook } from './firstLook';
import { saveCard } from './friends/actions';
import { useFriends } from './friends/known';

/** The emoji I start games with. */
export function FirstLookPage() {
  const { t } = useI18n();
  const emoji = useFirstLook();
  const card = useFriends()?.card;
  return (
    <>
      <p className="muted">{t.firstLookNote}</p>
      <EmojiForm
        mine={emoji}
        optional={!card}
        onSave={async (next) => {
          const leave = backFromHere('account');
          // The same one that friends see.
          if (card && next !== null) {
            if (!(await saveCard({ ...card, emoji: next }))) return false;
          } else saveFirstLook(next);
          leave();
          return true;
        }}
      />
    </>
  );
}
