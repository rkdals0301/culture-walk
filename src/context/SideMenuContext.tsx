'use client';

import { ReactNode, createContext, useContext, useState } from 'react';

interface SideMenuContextType {
  isOpen: boolean;
  hasOpened: boolean;
  openSideMenu: () => void;
  closeSideMenu: () => void;
}

const SideMenuContext = createContext<SideMenuContextType | undefined>(undefined);

export const useSideMenu = () => {
  const context = useContext(SideMenuContext);
  if (!context) {
    throw new Error('useSideMenu must be used within a SideMenuProvider');
  }
  return context;
};

export const SideMenuProvider = ({ children }: { children: ReactNode }) => {
  const [menuState, setMenuState] = useState<'unopened' | 'open' | 'closed'>('unopened');
  const isOpen = menuState === 'open';
  const hasOpened = menuState !== 'unopened';

  const openSideMenu = () => setMenuState('open');
  const closeSideMenu = () => setMenuState(current => (current === 'open' ? 'closed' : current));

  return (
    <SideMenuContext.Provider value={{ isOpen, hasOpened, openSideMenu, closeSideMenu }}>
      {children}
    </SideMenuContext.Provider>
  );
};
