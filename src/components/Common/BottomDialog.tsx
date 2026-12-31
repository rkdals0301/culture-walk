'use client';

import { useSwipeDismiss } from '@/hooks/useSwipeDismiss';
import { useI18n } from '@/i18n/useI18n';

import { type ReactNode, type RefObject, useId } from 'react';

import clsx from 'clsx';
import { X } from 'lucide-react';

interface BottomDialogProps {
  dialogRef: RefObject<HTMLDialogElement | null>;
  title: string;
  children: ReactNode;
  className?: string;
}

/**
 * A modal that rises from the bottom on phones. Open it with `dialogRef.current.showModal()`.
 * Its body is not a form, so it may hold pickers that have their own.
 */
const BottomDialog = ({ dialogRef, title, children, className }: BottomDialogProps) => {
  const { t } = useI18n();
  const titleId = useId();
  const close = () => dialogRef.current?.close();
  const swipeToClose = useSwipeDismiss('y', close, dialogRef);

  return (
    <dialog
      ref={dialogRef}
      className={clsx('filter-dialog sheet-dialog walk-rounded pointer-events-auto', className)}
      aria-labelledby={titleId}
      onClick={event => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className='flex max-h-[min(88dvh,42rem)] flex-col gap-4 p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]'>
        <header {...swipeToClose}>
          <h2 id={titleId}>{title}</h2>
          <button type='button' aria-label={t('닫기', 'Close')} onClick={close}>
            <X aria-hidden='true' size={22} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
};

export default BottomDialog;
