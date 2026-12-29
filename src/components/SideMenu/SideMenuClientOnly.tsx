'use client';

import { useSideMenu } from '@/context/SideMenuContext';

import dynamic from 'next/dynamic';

const SideMenu = dynamic(() => import('./SideMenu'), {
  loading: () => null,
  ssr: false,
});

const SideMenuClientOnly = () => {
  const { hasOpened } = useSideMenu();
  return hasOpened ? <SideMenu /> : null;
};

export default SideMenuClientOnly;
