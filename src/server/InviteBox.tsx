import type { GroupView } from '../../shared/view';
import { useAnswer } from '../hooks/answer';
import { useI18n } from '../i18n/context';
import { copyLink, fetchLink, newLink, shareLink } from './inviteLink';
import { Refused } from './Refused';

/** The link that lets the family in, for the admins; `renews`: who may put a new one in its place. */
export function InviteBox({ view, renews }: { view: GroupView; renews: boolean }) {
  const { t } = useI18n();
  const { id, version, title } = view;
  const {
    body: link,
    why,
    again,
    set,
  } = useAnswer(() => fetchLink(id), { about: `${id} ${version}` });
  return (
    <div className="inv">
      <b>{t.group.invite}</b>
      {why ? (
        <Refused why={why} again={again} />
      ) : (
        <p className="muted">{link ? t.group.inviteNote : t.loading}</p>
      )}
      {link && (
        <>
          <button
            type="button"
            className="wide"
            data-grp="share"
            onClick={() => void shareLink(link, title)}
          >
            {t.group.share}
          </button>
          <div className="row">
            <button
              type="button"
              className="ghost"
              data-grp="copy"
              data-link={link}
              onClick={() => void copyLink(link)}
            >
              {t.group.copy}
            </button>
            {renews && (
              <button
                type="button"
                className="ghost"
                data-grp="new-link"
                onClick={() => void newLink(id).then((next) => next && set(next))}
              >
                {t.group.newLink}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
