import { Dialog } from '../components/Dialog';
import { EmojiGrid } from '../components/EmojiGrid';
import { useI18n } from '../i18n/context';
import { setLook } from '../server/actions';
import { emojiOf } from '../store/select';
import { closeDialog, useGame } from '../store/store';

/** My emoji, out of those no other player has. */
export function EmojiDialog() {
  const s = useGame();
  const { t } = useI18n();
  const mine = s.me === null ? null : emojiOf(s, s.me);
  const taken = new Set(s.config.players.filter((p) => p !== s.me).map((p) => emojiOf(s, p)));
  return (
    <Dialog
      id="lookDlg"
      open={s.dialog?.kind === 'look'}
      onClose={closeDialog}
      title={t.chooseEmojiTitle}
    >
      <EmojiGrid
        mine={mine}
        taken={taken}
        onChoose={(emoji) => {
          closeDialog();
          void setLook(emoji);
        }}
      />
    </Dialog>
  );
}
