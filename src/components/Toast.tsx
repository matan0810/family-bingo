import { useEffect, useRef } from 'react';
import { useI18n } from '../i18n/context';
import { hideToast, useToast } from '../ui/toast';

export function Toast() {
  const now = useToast();
  const { text, shown, undo } = now;
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  // An open dialog covers all but the popovers opened after it: over one, the message opens anew.
  useEffect(() => {
    const popover = box.current;
    // Older browsers have none, and show it as a plain element.
    if (!popover || !('showPopover' in popover)) return;
    const isOpen = popover.matches(':popover-open');
    if (isOpen && now.shown && document.querySelector('dialog[open]')) popover.hidePopover();
    if (!popover.matches(':popover-open')) popover.showPopover();
  }, [now]);
  return (
    <div ref={box} id="toast" popover="manual" role="status" className={shown ? 'show' : undefined}>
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
