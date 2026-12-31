'use client';

import { useSwipeDismiss } from '@/hooks/useSwipeDismiss';
import { useI18n } from '@/i18n/useI18n';

import { useId, useRef, useState } from 'react';

import clsx from 'clsx';
import { Check, ChevronDown, X } from 'lucide-react';

interface FilterSelectProps {
  label: string;
  value: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  onChange: (value: string) => void;
  size?: 'sm' | 'md';
  className?: string;
  isActive?: boolean;
}

export const FilterSelect = ({
  label, value, options, onChange, size = 'md', className, isActive = value !== 'all',
}: FilterSelectProps) => {
  const { t } = useI18n();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(value);
  const [open, setOpen] = useState(false);
  // Only the bottom sheet on phones can be pulled down; wider screens show a popover.
  const swipeToClose = useSwipeDismiss('y', () => {
    if (window.matchMedia('(max-width: 767px)').matches) dialog.current?.close();
  }, dialog);
  const selected = options.find(option => option.value === value)?.label ?? value;

  return (
    <>
      <button
        type='button'
        className={clsx('filter-trigger', size === 'sm' && 'filter-compact', className)}
        aria-label={label}
        aria-describedby={id + '-value'}
        aria-haspopup='dialog'
        aria-expanded={open}
        data-active={isActive}
        onClick={event => {
          const panel = dialog.current;
          if (!panel) return;
          const rect = event.currentTarget.getBoundingClientRect();
          panel.style.setProperty('--origin-x', rect.left + 'px');
          panel.style.setProperty('--origin-y', rect.bottom + 8 + 'px');
          setDraft(value);
          setOpen(true);
          panel.showModal();
          requestAnimationFrame(() => panel.querySelector<HTMLInputElement>('input:checked')?.focus());
        }}
      >
        <span id={id + '-value'}>{selected}</span>
        <ChevronDown size={16} aria-hidden='true' />
      </button>
      <dialog
        ref={dialog}
        className='filter-dialog pointer-events-auto'
        aria-labelledby={id}
        onClose={() => setOpen(false)}
        onClick={event => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <form onSubmit={event => {
          event.preventDefault();
          dialog.current?.close();
          if (draft !== value) onChange(draft);
        }}>
          <header {...swipeToClose}>
            <h2 id={id}>{label}</h2>
            <button type='button' aria-label={t('닫기', 'Close')} onClick={() => dialog.current?.close()}>
              <X size={22} />
            </button>
          </header>
          <div className='filter-choices' data-many={options.length > 6}>
            {options.map(option => (
              <label key={option.value}>
                <input type='radio' name={id} value={option.value} checked={draft === option.value}
                  onChange={() => setDraft(option.value)} />
                {draft === option.value && <Check size={15} aria-hidden='true' />}
                {option.label}
              </label>
            ))}
          </div>
          <button type='submit' disabled={!options.some(option => option.value === draft)}>
            {t('행사 보기', 'Show events')}
          </button>
        </form>
      </dialog>
    </>
  );
};
