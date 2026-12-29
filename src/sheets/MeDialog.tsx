import { Dialog } from '../components/Dialog';
import { EmojiForm } from '../components/EmojiForm';
import { ActLine } from '../components/Line';
import { useI18n } from '../i18n/context';
import { close } from '../router/route';
import { quitGroup } from '../server/account';
import { setLook } from '../server/actions';
import { emojiOf, isOwner } from '../store/select';
import { useGame } from '../store/store';

/** What is mine in this game: my emoji, out of those no other player has, and leaving it. */
export function MeDialog({ me, open }: { me: string; open: boolean }) {
  const s = useGame();
  const { t } = useI18n();
  const taken = new Set(s.config.players.filter((p) => p !== me).map((p) => emojiOf(s, p)));
  return (
    <Dialog id="meDlg" className="sheet" open={open} onClose={close} title={me}>
      <EmojiForm
        mine={emojiOf(s, me)}
        taken={taken}
        onSave={(emoji) => emoji !== null && setLook(emoji)}
      />
      {/* The owner deletes the game instead: it is never handed over. */}
      {!isOwner(s, me) && (
        <div className="lines">
          <ActLine
            name="quit"
            icon="👋"
            color="#e5484d"
            label={t.group.quit}
            run={() => void quitGroup()}
          />
        </div>
      )}
    </Dialog>
  );
}
