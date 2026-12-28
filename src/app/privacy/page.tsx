import InfoPageShell from '@/components/Info/InfoPageShell';
import { createPageSocialMetadata } from '@/utils/siteMetadata';

import type { Metadata } from 'next';
import Link from 'next/link';

const TITLE = '개인정보처리방침 | 문화산책';
const DESCRIPTION = '문화산책의 개인정보 수집 여부, 위치 정보 사용 방식, 분석 및 광고 도구 사용에 관한 안내입니다.';

export const metadata: Metadata = {
  title: '개인정보처리방침',
  description: DESCRIPTION,
  alternates: {
    canonical: '/privacy',
  },
  ...createPageSocialMetadata({
    title: TITLE,
    description: DESCRIPTION,
    path: '/privacy',
    imageAlt: '문화산책 개인정보처리방침',
  }),
};

const PrivacyPage = () => {
  return (
    <InfoPageShell
      title='개인정보처리방침'
      description='문화산책은 서비스 제공에 필요한 범위에서만 정보를 사용하며, 별도의 회원가입 기능을 제공하지 않습니다.'
    >
      <section aria-labelledby='privacy-sections-title'>
        <h2 id='privacy-sections-title' className='sr-only'>
          개인정보처리방침 세부 내용
        </h2>
        <div className='divide-y divide-[var(--color-border-primary)] border-y border-[var(--color-border-primary)]'>
          <article className='grid gap-3 py-6 sm:grid-cols-[12rem_1fr] sm:gap-8'>
            <h3 className='text-lg font-semibold'>수집하는 정보</h3>
            <p className='text-sm leading-7 text-[var(--color-text-secondary)]'>
              문화산책은 회원가입, 댓글, 결제 기능을 제공하지 않으며 이름, 연락처, 주소와 같은 직접 식별 정보를
              자체적으로 수집하지 않습니다. 다만 서비스 안정성 확인을 위해 호스팅 및 분석 도구가 접속 시간, 브라우저
              정보, 기기 정보, 대략적인 지역 정보 같은 비식별 로그를 처리할 수 있습니다.
            </p>
          </article>
          <article className='grid gap-3 py-6 sm:grid-cols-[12rem_1fr] sm:gap-8'>
            <h3 className='text-lg font-semibold'>위치 정보 사용</h3>
            <p className='text-sm leading-7 text-[var(--color-text-secondary)]'>
              내 위치 기능은 브라우저 권한을 허용한 경우 지도 중심 이동과 거리순 정렬에 사용합니다. 거리순 정렬을
              선택하면 가까운 행사를 계산하기 위해 위치 좌표가 서비스 서버로 전송되며, 행사 데이터베이스나 캐시에
              저장하지 않습니다. 위치를 사용한 동안에는 지도 중심 좌표를 주소창 URL에 포함하지 않습니다. 브라우저
              권한 설정에서 언제든지 위치 접근을 차단할 수 있습니다.
            </p>
          </article>
          <article className='grid gap-3 py-6 sm:grid-cols-[12rem_1fr] sm:gap-8'>
            <h3 className='text-lg font-semibold'>찜한 행사</h3>
            <p className='text-sm leading-7 text-[var(--color-text-secondary)]'>
              찜 목록은 사용 중인 브라우저에만 저장됩니다. 찜한 행사 화면을 열면 최신 일정을 확인하기 위해 행사 번호가
              서비스 서버로 전송되며, 누구의 찜인지 알 수 있는 정보는 함께 보내지 않습니다. 찜을 해제하거나 브라우저의
              사이트 데이터를 지우면 목록이 삭제됩니다.
            </p>
          </article>
          <article className='grid gap-3 py-6 sm:grid-cols-[12rem_1fr] sm:gap-8'>
            <h3 className='text-lg font-semibold'>분석 및 광고</h3>
            <p className='text-sm leading-7 text-[var(--color-text-secondary)]'>
              서비스 품질 개선과 광고 제공을 위해 Google Analytics, Google AdSense 등 제3자 도구가 사용될 수 있습니다.
              이 과정에서 쿠키 또는 유사 기술이 사용될 수 있으며, 사용자는 브라우저 설정 또는 Google 광고 설정에서
              맞춤형 광고와 쿠키 사용을 관리할 수 있습니다.
            </p>
          </article>
          <article className='grid gap-3 py-6 sm:grid-cols-[12rem_1fr] sm:gap-8'>
            <h3 className='text-lg font-semibold'>문의</h3>
            <div className='grid gap-3'>
              <p className='text-sm leading-7 text-[var(--color-text-secondary)]'>
                개인정보 처리와 서비스 운영 관련 문의는 문의 페이지를 통해 접수할 수 있습니다. 접수된 문의는 서비스
                개선과 오류 확인 목적에 한해 사용합니다.
              </p>
              <Link
                href='/contact'
                className='inline-flex min-h-11 w-fit items-center rounded-lg border border-[var(--color-border-control)] px-4 text-sm font-semibold transition hover:bg-[var(--color-interactive-hover)] active:bg-[var(--color-interactive-active)]'
              >
                문의 페이지로 이동
              </Link>
            </div>
          </article>
        </div>
      </section>
    </InfoPageShell>
  );
};

export default PrivacyPage;
