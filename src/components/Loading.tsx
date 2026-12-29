import { useI18n } from '../i18n/context';

/** While something is on its way. */
export function Loading() {
  const { t } = useI18n();
  return <p className="muted">{t.loading}</p>;
}
