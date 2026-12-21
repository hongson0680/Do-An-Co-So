import { Fragment, ReactNode, useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showCloseButton?: boolean;
  footer?: ReactNode;
}

const Modal = ({ open, onClose, title, children, size = 'md', showCloseButton = true, footer }: ModalProps) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  // Keep the latest close handler without making the focus lifecycle depend on
  // inline callbacks from parent forms. Otherwise every keystroke can recreate
  // onClose, run the effect cleanup, and move focus back to the close button.
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement;
    const timer = window.setTimeout(() => closeRef.current?.focus(), 0);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
      if (document.activeElement === document.body) previousFocus.current?.focus?.();
      previousFocus.current = null;
    };
  }, [open]);

  if (!open) return null;

  const sizes = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };
  const titleId = title ? `modal-title-${title.replace(/\s+/g, '-').toLowerCase()}` : undefined;

  return (
    <Fragment>
      <button type="button" aria-label="Đóng hộp thoại" className="fixed inset-0 z-40 cursor-default bg-ink/55 motion-safe:animate-[backdrop-in_180ms_var(--ease-enter)]" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5" role="presentation">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className={`qltd-panel flex max-h-[min(92vh,900px)] w-full ${sizes[size]} flex-col overflow-hidden motion-safe:animate-[modal-in_220ms_var(--ease-enter)]`}
          onClick={(event) => event.stopPropagation()}
        >
          {(title || showCloseButton) && (
            <div className="qltd-modal-header flex shrink-0 items-center justify-between gap-4 border-b border-[#eef2f7] px-5 py-4 sm:px-6">
              {title && <h2 id={titleId} className="text-base font-semibold tracking-[-0.01em] text-ink">{title}</h2>}
              {showCloseButton && (
                <button
                  ref={closeRef}
                  type="button"
                  aria-label="Đóng"
                  title="Đóng"
                  onClick={onClose}
                  className="qltd-modal-close qltd-control flex h-9 w-9 shrink-0 items-center justify-center text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-jade-600"
                >
                  <X size={18} />
                </button>
              )}
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
          {footer && (
            <div className="qltd-modal-footer flex shrink-0 flex-wrap justify-end gap-3 border-t border-[#eef2f7] bg-slate-50/60 px-5 py-4 sm:px-6">
              {footer}
            </div>
          )}
        </div>
      </div>
    </Fragment>
  );
};

export default Modal;
