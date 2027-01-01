import { useState } from 'react';
import { COLORS, MAX_LENGTH } from '../../../shared/game/config';
import type { Card } from '../../../shared/friends/view';
import { EmojiGrid } from '../../components/EmojiGrid';
import { Field } from '../../components/Field';
import { useSending } from '../../hooks/sending';
import { useI18n } from '../../i18n/context';
import { backFromHere } from '../../router/route';
import { toast } from '../../ui/toast';
import { lastNickname } from '../account';
import { useFirstLook } from '../firstLook';
import { useAccount } from '../session';
import { acceptFriend, askFriend, saveCard } from './actions';

/** A request, or a yes, that was asked for before there was a card. */
export interface Waiting {
  act: 'ask' | 'accept';
  person: { id: string; name: string };
}

/** How my friends see me. The first time, whatever it was chosen for happens with it. */
export function CardPage({ card, waiting }: { card: Card | undefined; waiting: Waiting | null }) {
  const { t } = useI18n();
  const look = useFirstLook();
  const account = useAccount()?.name ?? '';
  const [name, setName] = useState(
    () => card?.name ?? (lastNickname() ?? account).slice(0, MAX_LENGTH.name),
  );
  const [emoji, setEmoji] = useState(card?.emoji ?? look);
  const { busy, submit } = useSending();
  const next = name.trim();
  const same = next === card?.name && emoji === card.emoji;
  const save = async () => {
    const leave = backFromHere('friends');
    if (emoji === null || !(await saveCard({ name: next, emoji }))) return;
    if (!waiting) toast(t.saved);
    else await (waiting.act === 'ask' ? askFriend : acceptFriend)(waiting.person);
    leave();
  };
  const act = waiting && (waiting.act === 'ask' ? t.friends.saveAndAsk : t.friends.saveAndAccept);
  return (
    <form onSubmit={submit(save)}>
      <p className="muted">{t.friends.cardNote}</p>
      <div className="seen" style={{ '--c': COLORS.get(emoji ?? '') ?? 'var(--line)' }}>
        <span aria-hidden="true">{emoji ?? '?'}</span>
        <b dir="auto">{next}</b>
      </div>
      <Field
        id="cardName"
        label={t.friends.nickname}
        required
        maxLength={MAX_LENGTH.name}
        value={name}
        onChange={setName}
      />
      <EmojiGrid mine={emoji} onChoose={setEmoji} />
      <div className="row save">
        <button type="submit" disabled={busy || !next || emoji === null || same}>
          {waiting && act ? act(waiting.person.name) : t.save}
        </button>
      </div>
    </form>
  );
}
