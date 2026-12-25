import { useI18n } from '../i18n/context';
import { hideToast, useToast } from '../ui/toast';

export function Toast() {
  const { text, shown, undo } = useToast();
  const { t } = useI18n();
  return (
    <div id="toast" role="status" className={shown ? 'show' : undefined}>
      {text}
      {undo && (
        <button
          type="button"
          data-act="undo"
          onClick={() => {
            hideToast();
            undo();
          }}
        >
          {t.undo}
        </button>
      )}
    </div>
  );
}
