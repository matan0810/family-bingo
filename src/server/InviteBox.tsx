import { useEffect, useState } from 'react';
import type { GroupView } from '../../shared/view';
import { useI18n } from '../i18n/context';
import { copyLink, fetchLink, newLink, shareLink } from './inviteLink';

/** The link that lets the family in, for the admins; `renews`: who may put a new one in its place. */
export function InviteBox({ view, renews }: { view: GroupView; renews: boolean }) {
  const { t } = useI18n();
  const { id, version, title } = view;
  const [link, setLink] = useState<string | null | 'failed' | undefined>();
  useEffect(() => {
    let here = true;
    void fetchLink(id).then((next) => {
      if (here) setLink(next === undefined ? 'failed' : next);
    });
    return () => {
      here = false;
    };
  }, [id, version]);
  const known = link !== 'failed' && link;
  const renew = renews && (
    <button
      type="button"
      className={known ? 'ghost' : 'wide'}
      data-grp="new-link"
      onClick={() => void newLink(id).then((next) => next && setLink(next))}
    >
      {known ? t.group.newLink : t.group.makeLink}
    </button>
  );
  const note = {
    failed: t.group.refused.failed,
    none: renews ? t.group.inviteLost : t.group.inviteLostAdmin,
    loading: t.loading,
  }[link === 'failed' ? 'failed' : link === null ? 'none' : 'loading'];
  return (
    <div className="inv">
      <b>{t.group.invite}</b>
      <p className="muted">{known ? t.group.inviteNote : note}</p>
      {link === null && renew}
      {known && (
        <>
          <button
            type="button"
            className="wide"
            data-grp="share"
            onClick={() => void shareLink(known, title)}
          >
            {t.group.share}
          </button>
          <div className="row">
            <button
              type="button"
              className="ghost"
              data-grp="copy"
              data-link={known}
              onClick={() => void copyLink(known)}
            >
              {t.group.copy}
            </button>
            {renew}
          </div>
        </>
      )}
    </div>
  );
}
