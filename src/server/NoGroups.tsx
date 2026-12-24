import { MiniCard } from '../components/MiniCard';
import { useI18n } from '../i18n/context';
import { open } from '../router/route';
import { useAccount } from './session';

/** The first screen after signing in: a welcome, and the one thing to do. */
export function NoGroups() {
  const { t } = useI18n();
  const name = useAccount()?.name;
  return (
    <section className="welcome">
      <MiniCard />
      <h1 className="wtitle" dir="auto">
        {name ? t.group.hi(name) : t.brand}
      </h1>
      <p className="wsub">{t.group.none}</p>
      <button type="button" className="go" data-act="new-group" onClick={() => open('groups/new')}>
        {t.group.createFirst}
      </button>
      <p className="muted invited">{t.group.haveInvite}</p>
    </section>
  );
}
