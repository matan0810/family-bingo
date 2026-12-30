import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useI18n } from '../i18n/context';

interface Props {
  id: string;
  title: ReactNode;
  open: boolean;
  /** Asked to close: by ✕, a tap outside or Escape. `false` when it stays open. */
  onClose: () => unknown;
  className?: string | undefined;
  /** Back to what this page of the dialog was opened from. */
  onBack?: (() => void) | undefined;
  /** No ✕: its own buttons close it. */
  plain?: boolean;
  /** A button of its own, beside the ✕. */
  tool?: ReactNode;
  children: ReactNode;
}

/** A dialog with its title and ✕ always in sight. It closes only when its owner says so. */
export function Dialog(props: Props) {
  const { id, title, open, onClose, onBack, plain, tool, className, children } = props;
  const { t } = useI18n();
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  /** Where the press began: a selection dragged out of a text field is not a tap outside. */
  const pressedOutside = useRef(false);
  useLayoutEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      id={id}
      className={className}
      aria-labelledby={titleId}
      onPointerDown={(e) => {
        pressedOutside.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && pressedOutside.current) onClose();
      }}
      onCancel={(e) => {
        // A file picker inside sends one of its own.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        // The browser may close it on a second Escape without asking.
        if (open && onClose() === false) dialog.current?.showModal();
      }}
    >
      {open && (
        <>
          <div className="dlg-head">
            {onBack && (
              <button type="button" className="ghost back" aria-label={t.back} onClick={onBack} />
            )}
            <h2 id={titleId}>{title}</h2>
            {tool}
            {!plain && (
              <button type="button" className="ghost x" aria-label={t.close} onClick={onClose}>
                ✕
              </button>
            )}
          </div>
          <div className="dlg">{children}</div>
        </>
      )}
    </dialog>
  );
}
