'use client';

import { reportClientError } from '@/client/reportClientError';
import CultureDetailError from '@/components/CultureDetail/CultureDetailError';
import { useI18n } from '@/i18n/useI18n';

import { useEffect } from 'react';

export default function CultureError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const { t } = useI18n();

  useEffect(() => {
    reportClientError('boundary', 'culture-detail', error);
  }, [error]);

  return <CultureDetailError retry={retry} backHref='/' backLabel={t('행사 목록으로', 'Back to events')} />;
}
