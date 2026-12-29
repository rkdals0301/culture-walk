'use client';

import IconButton from '@/components/Common/IconButton';
import { useI18n } from '@/i18n/useI18n';
import { useTheme } from '@/providers/ThemeProvider';

import React, { useEffect, useState } from 'react';

import DarkModeIcon from '../../../public/assets/images/dark-mode-icon.svg';
import LightModeIcon from '../../../public/assets/images/light-mode-icon.svg';

// 다크모드 아이콘

interface ThemeToggleProps {
  className?: string;
}

const ThemeToggle = ({ className }: ThemeToggleProps) => {
  const { t } = useI18n();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === 'dark';

  useEffect(() => {
    if (!mounted) {
      return;
    }

    const updateThemeColor = () => {
      const themeColor = getComputedStyle(document.documentElement).getPropertyValue('--color-bg-primary').trim();
      if (!themeColor) {
        return;
      }

      document.querySelectorAll<HTMLMetaElement>("meta[name='theme-color']").forEach(meta => {
        meta.content = themeColor;
      });
    };

    updateThemeColor();
    const observer = new MutationObserver(updateThemeColor);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    return () => observer.disconnect();
  }, [mounted]);

  const handleClick = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  return (
    <IconButton
      ariaLabel={isDark ? t('라이트모드로 전환', 'Switch to light mode') : t('다크모드로 전환', 'Switch to dark mode')}
      title={isDark ? t('라이트모드로 전환', 'Switch to light mode') : t('다크모드로 전환', 'Switch to dark mode')}
      onClick={handleClick}
      variant='secondary'
      className={className ?? 'size-11 border-transparent hover:border-transparent'}
      icon={isDark ? <LightModeIcon /> : <DarkModeIcon />}
    />
  );
};

export default ThemeToggle;
