'use client';

import { reportClientError } from '@/client/reportClientError';
import AppErrorFallback from '@/components/Common/AppErrorFallback';

import { useEffect } from 'react';

export default function AppError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    reportClientError('boundary', 'app', error);
  }, [error]);

  return <AppErrorFallback retry={retry} />;
}
