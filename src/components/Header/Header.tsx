'use client';

import { WalkMark } from '@/components/Common/WalkMark';
import IconButton from '@/components/Common/IconButton';
import LanguageLink from '@/components/Navigation/LanguageLink';
import ThemeToggleButton from '@/components/Theme/ThemeToggleButton';
import { NAVIGATION_LINKS } from '@/constants/navigation';
import { useSideMenu } from '@/context/SideMenuContext';
import { stripLocale } from '@/i18n/locale';
import { useI18n } from '@/i18n/useI18n';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import clsx from 'clsx';

import SideMenuIcon from '../../../public/assets/images/menu-icon.svg';

const Header = () => {
  const { href, t } = useI18n();
  const { openSideMenu } = useSideMenu();
  const pathname = stripLocale(usePathname());

  // The culture detail view (/cultures/[id]) has its own dedicated sticky header
  if (pathname.startsWith('/cultures/')) {
    return null;
  }

  return (
    <header
      className={clsx(
        'walk-bar safe-area-header-offset pointer-events-auto fixed inset-x-0 top-0 z-30 bg-[var(--color-surface-primary)]',
        // The phone map has its own search row and takes the whole screen.
        pathname.startsWith('/map') && 'max-md:hidden'
      )}
    >
      {pathname === '/' ? (
        <a
          href='#feed-content'
          className='safe-area-skip-link pointer-events-none fixed z-[70] bg-[var(--color-brand-primary)] px-4 py-3 text-sm font-semibold text-[var(--color-brand-on-primary)] opacity-0 transition-opacity duration-200 focus-visible:pointer-events-auto focus-visible:opacity-100'
        >
          {t('행사 둘러보기로 건너뛰기', 'Skip to events')}
        </a>
      ) : pathname === '/map' ? (
        <a
          href='#culture-list'
          className='safe-area-skip-link pointer-events-none fixed z-[70] bg-[var(--color-brand-primary)] px-4 py-3 text-sm font-semibold text-[var(--color-brand-on-primary)] opacity-0 transition-opacity duration-200 focus-visible:pointer-events-auto focus-visible:opacity-100'
        >
          {t('행사 목록으로 건너뛰기', 'Skip to the event list')}
        </a>
      ) : null}
      <div className='explore-frame flex h-14 items-center gap-3 text-[var(--color-text-primary)] sm:h-16 lg:gap-8'>
        <Link href={href('/')} prefetch={false} className='mr-auto inline-flex min-h-11 items-center text-lg font-extrabold tracking-[-0.03em] sm:text-xl'>
          <span className='walk-wordmark'><WalkMark />{t('문화산책', 'CultureWalk')}</span>
        </Link>
        <nav className='hidden items-center gap-6 lg:flex' aria-label={t('주요 메뉴', 'Main menu')}>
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
                href={href(link.href)}
                prefetch={false}
                aria-current={isActive ? 'page' : undefined}
                className={clsx(
                  'inline-flex min-h-11 items-center text-[0.9375rem] font-semibold decoration-[3px] underline-offset-8 hover:underline',
                  isActive && 'font-extrabold underline decoration-[var(--color-accent-primary)]'
                )}
              >
                {t(link.label, link.labelEn)}
              </Link>
            );
          })}
        </nav>
        <div className='flex shrink-0 items-center' data-keeps-detail-open>
          {/* Phones keep these in the side menu; the saved list also shows them up here. */}
          <div className={pathname === '/saved' ? 'flex' : 'hidden lg:flex'}>
            <LanguageLink />
            <ThemeToggleButton />
          </div>
          <IconButton
            icon={<SideMenuIcon />}
            ariaLabel={t('사이드메뉴 열기', 'Open menu')}
            onClick={openSideMenu}
            variant='secondary'
            className='-mr-3 size-11 border-transparent hover:border-transparent lg:hidden'
          />
        </div>
      </div>
    </header>
  );
};

export default Header;
