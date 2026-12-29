import { can } from '../../shared/capabilities';
import { roleIn, useView } from './group';
import { InviteBox } from './InviteBox';
import { Members } from './Members';

/** Who is in the game, for everyone, and to each role what it may do about them. */
export function PeoplePage() {
  const view = useView();
  if (!view) return null;
  const role = roleIn(view);
  return (
    <div id="grp">
      {can(role, 'invite.read') && <InviteBox view={view} renews={can(role, 'invite.rotate')} />}
      <Members view={view} role={role} />
    </div>
  );
}
