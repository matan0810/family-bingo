import { useI18n } from '../i18n/context';

export function Loading() {
  const { t } = useI18n();
  return <p className="muted">{t.loading}</p>;
}
