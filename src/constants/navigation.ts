export interface NavigationLink {
  href: string;
  label: string;
}

export const NAVIGATION_LINKS: NavigationLink[] = [
  { href: '/', label: '둘러보기' },
  { href: '/map', label: '문화지도' },
  { href: '/saved', label: '찜한 행사' },
  { href: '/about', label: '서비스 소개' },
  { href: '/contact', label: '문의하기' },
];
