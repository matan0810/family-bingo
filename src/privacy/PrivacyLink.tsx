import type { ReactNode } from 'react';
import { useI18n } from '../i18n/context';
import { open } from '../router/route';
import { ADDRESS } from './page';

/** Opens the privacy page over the screen; a real link, so that it can be copied, or opened in a tab. */
export function PrivacyLink({ children }: { children?: ReactNode }) {
  const { t, language } = useI18n();
  return (
    <a
      href={ADDRESS[language]}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        open('privacy');
      }}
    >
      {children ?? t.privacy}
    </a>
  );
}
