'use client';

import IconButton from '@/components/Common/IconButton';
import ThemeToggleButton from '@/components/Theme/ThemeToggleButton';
import { useSideMenu } from '@/context/SideMenuContext';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { Heart } from 'lucide-react';

import SideMenuIcon from '../../../public/assets/images/menu-icon.svg';

import { NAVIGATION_LINKS } from '@/constants/navigation';

const Header = () => {
  const { openSideMenu } = useSideMenu();
  const pathname = usePathname();

  // The culture detail view (/cultures/[id]) has its own dedicated sticky header
  if (pathname.startsWith('/cultures/')) {
    return null;
  }

  const handleOpenSideMenu = () => {
    openSideMenu();
  };

  return (
    <header className='safe-area-header-offset pointer-events-auto fixed inset-x-0 top-0 z-30 border-b border-[var(--color-border-primary)] bg-[var(--color-surface-primary)] backdrop-blur-md transition-colors'>
      {pathname === '/' ? (
        <a
          href='#feed-content'
          className='safe-area-skip-link pointer-events-none fixed z-[70] rounded-lg bg-[var(--color-brand-primary)] px-4 py-3 text-sm font-semibold text-[var(--color-brand-on-primary)] opacity-0 transition-opacity duration-200 focus-visible:pointer-events-auto focus-visible:opacity-100'
        >
          행사 둘러보기로 건너뛰기
        </a>
      ) : pathname === '/map' ? (
        <a
          href='#culture-list'
          className='safe-area-skip-link pointer-events-none fixed z-[70] rounded-lg bg-[var(--color-brand-primary)] px-4 py-3 text-sm font-semibold text-[var(--color-brand-on-primary)] opacity-0 transition-opacity duration-200 focus-visible:pointer-events-auto focus-visible:opacity-100'
        >
          행사 목록으로 건너뛰기
        </a>
      ) : null}
      <div className='mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 text-[var(--color-text-primary)]'>
        <div className='flex min-w-0 items-center gap-2 sm:gap-3'>
          <IconButton
            icon={<SideMenuIcon />}
            ariaLabel='사이드메뉴 열기'
            onClick={handleOpenSideMenu}
            variant='secondary'
            className='size-11 rounded-lg transition-colors hover:bg-[var(--color-surface-chip)]'
          />
          <Link href='/' className='group flex min-w-0 items-center gap-2 sm:gap-2.5 transition-opacity duration-150 hover:opacity-90'>
            <Image
              src='/assets/images/brand-logo.svg'
              alt=''
              width={32}
              height={32}
              className='size-7 sm:size-8 transition-transform duration-150 group-hover:scale-105'
            />
            <div className='min-w-0'>
              <span className='block truncate text-sm font-bold tracking-tight sm:text-base'>문화산책</span>
            </div>
          </Link>
        </div>
        <nav className='hidden items-center gap-1 lg:flex' aria-label='주요 메뉴'>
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
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex h-9 items-center rounded-lg px-3 text-xs font-semibold transition-all duration-150 ${
                  isActive
                    ? 'bg-[var(--color-brand-subtle)] text-[var(--color-brand-primary)] shadow-2xs'
                    : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-chip)] hover:text-[var(--color-brand-primary)] active:scale-95'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className='flex shrink-0 items-center gap-1.5' data-keeps-detail-open>
          <Link
            href='/saved'
            aria-label='찜한 행사'
            aria-current={pathname === '/saved' ? 'page' : undefined}
            className='flex size-11 items-center justify-center rounded-lg border border-[var(--color-border-primary)] bg-[var(--color-surface-secondary)] text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-border-control)] hover:bg-[var(--color-surface-chip)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] lg:hidden'
          >
            <Heart aria-hidden='true' className='size-4 sm:size-5' strokeWidth={2} />
          </Link>
          <ThemeToggleButton />
        </div>
      </div>
    </header>
  );
};

export default Header;
