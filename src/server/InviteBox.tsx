import type { GroupView } from '../../shared/view';
import { useI18n } from '../i18n/context';
import { useInviteLink } from './invites';
import { copyInvite, newInvite, shareInvite } from './manage';

/** The link that lets the family in. */
export function InviteBox({ view }: { view: GroupView }) {
  const { t } = useI18n();
  const link = useInviteLink(view.id);
  const renew = (
    <button
      type="button"
      className={link ? 'ghost' : 'wide'}
      data-grp="new-link"
      onClick={() => void newInvite()}
    >
      {link ? t.group.newLink : t.group.makeLink}
    </button>
  );
  return (
    <>
      <p className="label">{t.group.invite}</p>
      <div className="inv">
        <p className="muted">{link ? t.group.inviteNote : t.group.inviteElsewhere}</p>
        {link && (
          <button
            type="button"
            className="wide"
            data-grp="share"
            onClick={() => void shareInvite(link, view.title)}
          >
            {t.group.share}
          </button>
        )}
        <div className="row">
          {link && (
            <button
              type="button"
              className="ghost"
              data-grp="copy"
              data-link={link}
              onClick={() => void copyInvite(link)}
            >
              {t.group.copy}
            </button>
          )}
          {renew}
        </div>
      </div>
    </>
  );
}
