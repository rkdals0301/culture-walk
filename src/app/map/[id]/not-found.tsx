import { POSTER_NOTICE_ACTION, PosterNotice, PosterNoticeActions } from '@/components/Common/PosterNotice';

import Link from 'next/link';

const NotFound = () => (
  <section className='mx-auto size-full max-w-[90rem] overflow-y-auto px-4 pb-8 pt-20 sm:px-6 lg:px-8 lg:pt-28'>
    <PosterNotice lettering={'없는\n페이지'} title='페이지를 찾을 수 없습니다.' heading='h1'>
      <p>주소가 바뀌었거나 끝난 행사일 수 있어요.</p>
      <PosterNoticeActions>
        <Link href='/' replace aria-label='홈으로' className={POSTER_NOTICE_ACTION}>
          홈으로
        </Link>
      </PosterNoticeActions>
    </PosterNotice>
  </section>
);

export default NotFound;
