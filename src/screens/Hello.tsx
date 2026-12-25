import { useI18n } from '../i18n/context';
import { open } from '../router/route';
import { colorOf, emojiOf } from '../store/select';
import { useGame } from '../store/store';

/** My emoji: a tap chooses another. */
export function MyEmoji({ me }: { me: string }) {
  const s = useGame();
  const { t } = useI18n();
  return (
    <button
      type="button"
      className="av"
      style={{ '--c': colorOf(s, me) }}
      aria-label={t.chooseEmoji}
      onClick={() => open('me')}
    >
      {emojiOf(s, me)}
    </button>
  );
}

export function Hello({ me }: { me: string }) {
  const { t } = useI18n();
  return (
    <div className="panel hello">
      <MyEmoji me={me} />
      <span className="t">{t.hello(me)}</span>
    </div>
  );
}
