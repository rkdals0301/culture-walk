'use client';

import { reportClientError } from '@/client/reportClientError';
import AppErrorFallback from '@/components/Common/AppErrorFallback';
import '@/styles/globals.scss';

import { useEffect } from 'react';

export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    reportClientError('boundary', 'global', error);
  }, [error]);

  return (
    <html lang='ko'>
      <body className='min-h-dvh font-body'>
        <main className='min-h-dvh w-full'>
          <AppErrorFallback fullScreen retry={retry} />
        </main>
      </body>
    </html>
  );
}
