'use client';

import { POSTER_NOTICE_ACTION, PosterNotice, PosterNoticeActions } from '@/components/Common/PosterNotice';
import { useI18n } from '@/i18n/useI18n';

import Link from 'next/link';

const NotFound = () => {
  const { href, t } = useI18n();

  return (
    <section className='mx-auto size-full max-w-[90rem] overflow-y-auto px-4 pb-8 pt-20 sm:px-6 lg:px-8 lg:pt-28'>
      <PosterNotice
        lettering={t('없는\n페이지', 'Not\nhere')}
        title={t('페이지를 찾을 수 없습니다.', 'We could not find this page.')}
        heading='h1'
      >
        <p>
          {t('주소가 바뀌었거나 끝난 행사일 수 있어요.', 'The address may have changed, or the event may be over.')}
        </p>
        <PosterNoticeActions>
          <Link href={href('/')} replace aria-label={t('홈으로', 'Go to home')} className={POSTER_NOTICE_ACTION}>
            {t('홈으로', 'Go to home')}
          </Link>
        </PosterNoticeActions>
      </PosterNotice>
    </section>
  );
};

export default NotFound;
