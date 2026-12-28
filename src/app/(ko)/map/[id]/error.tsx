'use client';

import { reportClientError } from '@/client/reportClientError';
import CultureDetailError from '@/components/CultureDetail/CultureDetailError';
import { useI18n } from '@/i18n/useI18n';

import { useEffect } from 'react';

export default function MapCultureError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const { t } = useI18n();

  useEffect(() => {
    reportClientError('boundary', 'map-detail', error);
  }, [error]);

  return <CultureDetailError retry={retry} backHref='/map' backLabel={t('지도로 돌아가기', 'Back to the map')} />;
}
