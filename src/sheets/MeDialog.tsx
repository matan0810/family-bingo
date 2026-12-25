import { Dialog } from '../components/Dialog';
import { EmojiGrid } from '../components/EmojiGrid';
import { ActLine, GoLine } from '../components/Line';
import { useI18n } from '../i18n/context';
import { close } from '../router/route';
import { quitGroup } from '../server/account';
import { setLook } from '../server/actions';
import { colorOf, emojiOf, isOwner } from '../store/select';
import { useGame } from '../store/store';

/** What is mine in this game: my emoji, out of those no other player has, and leaving it. */
export function MeDialog({ me, open }: { me: string; open: boolean }) {
  const s = useGame();
  const { t } = useI18n();
  const taken = new Set(s.config.players.filter((p) => p !== me).map((p) => emojiOf(s, p)));
  return (
    <Dialog id="meDlg" className="sheet" open={open} onClose={close} title={me}>
      <div className="myface" style={{ '--c': colorOf(s, me) }} aria-hidden="true">
        {emojiOf(s, me)}
      </div>
      <p className="label">{t.myEmoji}</p>
      <EmojiGrid mine={emojiOf(s, me)} taken={taken} onChoose={(emoji) => void setLook(emoji)} />
      <div className="lines">
        <GoLine to="me/how" icon="❓" color="#ffb703" label={t.howPlain} />
        {/* The owner hands the game over first, or deletes it. */}
        {!isOwner(s, me) && (
          <ActLine
            name="quit"
            icon="👋"
            color="#e5484d"
            label={t.group.quit}
            run={() => void quitGroup()}
          />
        )}
      </div>
    </Dialog>
  );
}
