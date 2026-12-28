'use client';

import IconButton from '@/components/Common/IconButton';
import { NAVIGATION_LINKS } from '@/constants/navigation';
import { useSideMenu } from '@/context/SideMenuContext';
import { useDialogFocusTrap } from '@/hooks/useDialogFocusTrap';

import { useEffect, useRef } from 'react';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import clsx from 'clsx';

import CloseIcon from '../../../public/assets/images/close-icon.svg';

const SideMenu = () => {
  const { isOpen, closeSideMenu } = useSideMenu();
  const pathname = usePathname();
  const panelRef = useRef<HTMLElement>(null);

  useDialogFocusTrap(isOpen, panelRef, closeSideMenu, '[aria-label="사이드메뉴 닫기"]');

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  return (
    <>
      <div
        className={clsx(
          'fixed inset-0 z-[70] size-full bg-[var(--color-overlay)] transition-opacity duration-300',
          isOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        )}
        onClick={closeSideMenu}
        aria-hidden='true'
      />

      <aside
        ref={panelRef}
        className={clsx(
          'safe-area-side-panel fixed right-0 top-0 z-[80] flex h-dvh w-[calc(100vw-16px)] max-w-[320px] flex-col border-l-2 border-[var(--color-border-strong)] bg-[var(--color-surface-primary)] transition-transform duration-300 ease-out',
          isOpen ? 'translate-x-0' : 'translate-x-full'
        )}
        role='dialog'
        aria-modal='true'
        aria-labelledby='side-menu-title'
        aria-hidden={!isOpen}
        inert={!isOpen}
        tabIndex={-1}
      >
        <div className='flex items-center justify-between gap-4'>
          <h2 id='side-menu-title' className='text-lg font-extrabold tracking-[-0.03em]'>
            <Link href='/' onClick={closeSideMenu}>
              문화산책
            </Link>
          </h2>
          <IconButton
            icon={<CloseIcon />}
            ariaLabel='사이드메뉴 닫기'
            onClick={closeSideMenu}
            variant='secondary'
            className='-mr-3 size-11 border-transparent hover:border-transparent'
          />
        </div>

        <nav className='mt-8' aria-label='주요 메뉴'>
          {NAVIGATION_LINKS.map(link => {
            const isActive =
              link.href === '/'
                ? pathname === '/'
                : link.href === '/map'
                  ? pathname?.startsWith('/map')
                  : pathname === link.href;

            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={closeSideMenu}
                aria-current={isActive ? 'page' : undefined}
                className={clsx(
                  'flex min-h-14 items-center text-[1.75rem] font-extrabold tracking-[-0.04em] decoration-4 underline-offset-8 hover:underline',
                  isActive && 'underline'
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className='mt-auto pt-4'>
          <Link
            href='/privacy'
            onClick={closeSideMenu}
            className='inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline'
          >
            개인정보처리방침
          </Link>
        </div>
      </aside>
    </>
  );
};

export default SideMenu;
