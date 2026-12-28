export interface NavigationLink {
  href: string;
  label: string;
  labelEn: string;
}

export const NAVIGATION_LINKS: NavigationLink[] = [
  { href: '/', label: '둘러보기', labelEn: 'Events' },
  { href: '/map', label: '문화지도', labelEn: 'Map' },
  { href: '/saved', label: '찜한 행사', labelEn: 'Saved' },
  { href: '/about', label: '서비스 소개', labelEn: 'About' },
  { href: '/contact', label: '문의하기', labelEn: 'Contact' },
];
