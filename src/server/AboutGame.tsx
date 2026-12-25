import { can } from '../../shared/capabilities';
import { GroupDanger } from './GroupDanger';
import { GroupLog } from './GroupLog';
import { GroupTitle } from './GroupTitle';
import { useView } from './group';

/** The game itself, under what runs it: its name, its log and its end. */
export function AboutGame() {
  const view = useView();
  const role = view?.members.find((m) => m.id === view.me)?.role;
  if (!view || !role) return null;
  return (
    <>
      {can(role, 'settings.write') && <GroupTitle key={view.title} title={view.title} />}
      {can(role, 'audit.read') && <GroupLog view={view} />}
      {can(role, 'group.delete') && <GroupDanger writing={view.status === 'entry'} />}
    </>
  );
}
