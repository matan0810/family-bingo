import { useState } from 'react';
import type { GroupView } from '../../shared/view';
import { Fold } from '../components/Fold';
import { useAnswer } from '../hooks/answer';
import { useSending } from '../hooks/sending';
import { useI18n } from '../i18n/context';
import { toast } from '../ui/toast';
import { fetchCompanions } from './account';
import { invite } from './manage';
import { WithWhom } from './WithWhom';

/** Inviting whoever I played with to a game that is open already; folded, for it is rare. */
export function InviteKnown({ view, room }: { view: GroupView; room: number }) {
  const { t } = useI18n();
  const { id, version } = view;
  const { body: people } = useAnswer(() => fetchCompanions(id), { about: `${id} ${version}` });
  const [chosen, setChosen] = useState<string[]>([]);
  const { busy, run } = useSending();
  if (!people?.length) return null;
  // Someone chosen may have come in meanwhile.
  const still = chosen.filter((one) => people.some((p) => p.id === one));
  const sendThem = async () => {
    if (!(await invite(still))) return;
    setChosen([]);
    toast(t.group.invitedThem);
  };
  return (
    <Fold id="inviteKnown" title={t.group.inviteKnown}>
      <WithWhom people={people} chosen={still} most={room} onChange={setChosen} />
      <div className="row">
        <button
          type="button"
          className="wide"
          data-grp="invite"
          disabled={busy || !still.length}
          onClick={() => void run(sendThem)}
        >
          {t.group.inviteThem(still.length)}
        </button>
      </div>
    </Fold>
  );
}
