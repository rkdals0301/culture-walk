'use client';

import { WalkMark } from '@/components/Common/WalkMark';
import { LanguageSwitch } from '@/components/Navigation/LanguageLink';
import { NAVIGATION_LINKS, type NavigationLink } from '@/constants/navigation';
import { useSideMenu } from '@/context/SideMenuContext';
import { useDialogFocusTrap } from '@/hooks/useDialogFocusTrap';
import { useSavedCultures } from '@/hooks/useSavedCultures';
import { useSwipeDismiss } from '@/hooks/useSwipeDismiss';
import { stripLocale } from '@/i18n/locale';
import { useI18n } from '@/i18n/useI18n';
import { useTheme } from '@/providers/ThemeProvider';

import { useEffect, useRef } from 'react';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import clsx from 'clsx';
import { CalendarDays, Heart, MapPin, MessageCircleQuestion, Moon, Sun, X } from 'lucide-react';

const MENU_GROUPS = [
  { id: 'explore', label: '문화 탐색', labelEn: 'Explore', links: NAVIGATION_LINKS.slice(0, 3) },
  { id: 'help', label: '안내 및 지원', labelEn: 'About & help', links: NAVIGATION_LINKS.slice(3) },
];

const LINK_ICONS: Record<string, typeof MapPin> = {
  '/': CalendarDays,
  '/map': MapPin,
  '/contact': MessageCircleQuestion,
};

const THEMES = [
  { value: 'light', label: '라이트 모드', labelEn: 'Light', Icon: Sun },
  { value: 'dark', label: '다크 모드', labelEn: 'Dark', Icon: Moon },
] as const;

const SideMenu = () => {
  const { href, t } = useI18n();
  const { isOpen, closeSideMenu } = useSideMenu();
  const { resolvedTheme, setTheme } = useTheme();
  const savedCount = useSavedCultures().length;
  const pathname = stripLocale(usePathname());
  const panelRef = useRef<HTMLElement>(null);

  useDialogFocusTrap(isOpen, panelRef, closeSideMenu, '[data-dialog-close]');
  const swipeToClose = useSwipeDismiss('x', closeSideMenu, panelRef);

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

  const renderTrailing = (link: NavigationLink, isActive: boolean) => {
    // The saved count stays visible wherever you are.
    if (link.href === '/saved') {
      return (
        <span className='relative grid size-7 shrink-0 place-items-center'>
          <Heart
            aria-hidden='true'
            className={clsx(
              'size-7',
              savedCount > 0 && 'fill-[var(--color-accent-primary)] text-[var(--color-accent-primary)]'
            )}
            strokeWidth={1.8}
          />
          {savedCount > 0 && (
            <>
              <span
                aria-hidden='true'
                className='absolute inset-0 grid place-items-center pb-0.5 text-[0.625rem] font-extrabold tabular-nums text-[var(--color-accent-on-primary)]'
              >
                {Math.min(savedCount, 99)}
              </span>
              <span className='sr-only'>{t(`${savedCount}개`, `${savedCount} saved`)}</span>
            </>
          )}
        </span>
      );
    }

    if (isActive) {
      return <span aria-hidden='true' className='h-2.5 w-6 shrink-0 rounded-full bg-[var(--color-accent-primary)]' />;
    }

    const Icon = LINK_ICONS[link.href];
    return Icon ? <Icon aria-hidden='true' className='mx-0.5 size-6 shrink-0' strokeWidth={1.8} /> : null;
  };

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
        {...swipeToClose}
        className={clsx(
          'walk-drawer touch-pan-y safe-area-side-panel fixed right-0 top-0 z-[80] flex h-dvh w-[calc(100vw-48px)] max-w-[340px] flex-col bg-[var(--color-surface-primary)] transition-transform duration-300 ease-out',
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
            <Link href={href('/')} prefetch={false} onClick={closeSideMenu}>
              <span className='walk-wordmark'><WalkMark />{t('문화산책', 'CultureWalk')}</span>
            </Link>
          </h2>
          <button
            type='button'
            onClick={closeSideMenu}
            aria-label={t('사이드메뉴 닫기', 'Close menu')}
            data-dialog-close
            className='flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-chip)] hover:bg-[var(--color-interactive-hover)]'
          >
            <X aria-hidden='true' className='size-5' strokeWidth={2} />
          </button>
        </div>

        <nav className='mt-6 min-h-0 flex-1 overflow-y-auto' aria-label={t('주요 메뉴', 'Main menu')}>
          {MENU_GROUPS.map(group => (
            <div key={group.id} className='border-t border-[var(--color-divider)] py-3 first:border-t-0 first:pt-0'>
              <p id={`menu-${group.id}`} className='px-3 pb-2 text-xs font-bold text-[var(--color-text-secondary)]'>
                {t(group.label, group.labelEn)}
              </p>
              <ul aria-labelledby={`menu-${group.id}`} className='space-y-1'>
                {group.links.map(link => {
                  const isActive =
                    link.href === '/'
                      ? pathname === '/'
                      : link.href === '/map'
                        ? pathname.startsWith('/map')
                        : pathname === link.href;

                  return (
                    <li key={link.href}>
                      <Link
                        href={href(link.href)}
                        prefetch={false}
                        onClick={closeSideMenu}
                        aria-current={isActive ? 'page' : undefined}
                        className={clsx(
                          'flex min-h-12 items-center gap-3 rounded-[var(--radius-panel)] px-3 text-base font-bold',
                          isActive
                            ? 'bg-[var(--color-accent-subtle)] text-[var(--color-accent-text)]'
                            : 'hover:bg-[var(--color-surface-chip)]'
                        )}
                      >
                        <span aria-hidden='true' className='w-5 text-xs tabular-nums'>
                          {String(NAVIGATION_LINKS.indexOf(link) + 1).padStart(2, '0')}
                        </span>
                        <span className='min-w-0 flex-1'>{t(link.label, link.labelEn)}</span>
                        {renderTrailing(link, isActive)}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className='pt-4'>
          <div
            role='group'
            aria-label={t('화면 테마', 'Theme')}
            className='grid grid-cols-2 gap-1 rounded-full bg-[var(--color-surface-chip)] p-1'
          >
            {THEMES.map(({ value, label, labelEn, Icon }) => (
              <button
                key={value}
                type='button'
                onClick={() => setTheme(value)}
                aria-pressed={resolvedTheme === value}
                className={clsx(
                  'flex min-h-11 items-center justify-center gap-1.5 rounded-full border text-[0.8125rem] font-bold',
                  resolvedTheme === value
                    ? 'border-[var(--color-input-border)] bg-[var(--color-surface-secondary)]'
                    : 'border-transparent text-[var(--color-text-secondary)]'
                )}
              >
                <Icon aria-hidden='true' className='size-4' strokeWidth={2} />
                {t(label, labelEn)}
              </button>
            ))}
          </div>
          <div className='mt-2 flex items-center justify-between gap-3'>
            <Link
              href={href('/privacy')}
              prefetch={false}
              onClick={closeSideMenu}
              className='inline-flex min-h-11 items-center text-xs font-medium text-[var(--color-text-secondary)] underline-offset-4 hover:underline'
            >
              {t('개인정보처리방침', 'Privacy policy')}
            </Link>
            <LanguageSwitch />
          </div>
        </div>
      </aside>
    </>
  );
};

export default SideMenu;
