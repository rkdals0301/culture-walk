import InfoPageShell from '@/components/Info/InfoPageShell';
import { getRuntimeDeps } from '@/server/cloudflare';
import { getPublicHealthReport, type PublicHealthReport } from '@/server/publicHealth';

import type { Metadata } from 'next';
import Link from 'next/link';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: '운영 상태',
  description: '문화산책 D1 데이터베이스와 동기화 상태를 확인하는 운영 진단 화면입니다.',
  robots: {
    index: false,
    follow: false,
    noarchive: true,
  },
};

const formatDateTime = (value: string | null) => {
  if (!value) return '확인 불가';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '확인 불가';

  return new Intl.DateTimeFormat('ko-KR', {
    dateStyle: 'medium',
    timeStyle: 'medium',
    timeZone: 'Asia/Seoul',
  }).format(date);
};

const SOURCE_LABELS: Record<string, string> = {
  seoul: '서울 문화행사',
  kopis: 'KOPIS 전국 공연',
  daegu: '대구 공연·전시',
};

const describeSource = ({ keyConfigured, activeCount }: PublicHealthReport['body']['sources'][number]) => {
  const key = keyConfigured === null ? '키 필요 없음' : keyConfigured ? '키 있음' : '키 없음';
  return `${key} · ${activeCount.toLocaleString('ko-KR')}개 공개 중`;
};

const OpsPage = async () => {
  const report = await getPublicHealthReport(await getRuntimeDeps());
  const health = report.body;
  const statusLabel =
    health.status === 'healthy' ? '정상' : health.status === 'degraded' ? '주의' : '사용 불가';

  const accessibility = health.accessibilitySync;
  const accessibilityLabel = !accessibility
    ? '기록 없음'
    : `행사 ${accessibility.matchedEvents.toLocaleString('ko-KR')}개, 행사장 ${accessibility.matchedVenues.toLocaleString('ko-KR')}개 연결${accessibility.checkedAt ? ` · ${formatDateTime(accessibility.checkedAt)}` : ''}`;

  const facts = [
    { label: '서비스 상태', value: statusLabel },
    { label: '데이터 제공 방식', value: 'D1 + Cloudflare Edge Cache' },
    { label: '공개 행사 수', value: `${health.itemCount.toLocaleString('ko-KR')}개` },
    { label: '마지막 TourAPI 동기화', value: formatDateTime(health.lastSyncedAt) },
    {
      label: '동기화 경과',
      value:
        health.latestSync?.ageHours === null || health.latestSync?.ageHours === undefined
          ? '확인 불가'
          : `${health.latestSync.ageHours.toFixed(1)}시간`,
    },
    ...health.sources.map(source => ({ label: SOURCE_LABELS[source.source], value: describeSource(source) })),
    { label: '무장애 정보', value: accessibilityLabel },
  ];

  return (
    <InfoPageShell
      title='운영 상태를 빠르게 확인합니다.'
      description='민감한 데이터베이스 정보 없이 D1 공개 행사 수와 TourAPI 동기화 최신성을 표시합니다.'
      action={
        <Link className='info-map-action' href='/api/health'>
          원본 health JSON 보기
        </Link>
      }
    >
      <section className='info-section info-section-split' aria-labelledby='ops-health-title'>
        <div className='info-section-header'>
          <h2 id='ops-health-title' className='info-section-heading'>
            현재 공개 서비스 상태
          </h2>
          <p className='info-section-lede'>{health.message}</p>
        </div>
        <dl className='info-fact-grid'>
          {facts.map(fact => (
            <div key={fact.label} className='info-fact-item'>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <aside className='info-note' aria-label='운영 진단 범위 안내'>
        <div>
          <h2>공개 집계와 동기화 이력만 표시합니다.</h2>
          <p>
            상세 동기화 실행 로그는 GitHub Actions 일일 동기화 워크플로와 Cloudflare Worker 로그에서 확인합니다.
            브라우저 오류는 Cloudflare Worker 로그의 `client.error` 이벤트에서 경로·발생 위치·오류 종류별로 확인할 수
            있으며, 메시지나 stack trace는 수집하지 않습니다.
          </p>
        </div>
      </aside>
    </InfoPageShell>
  );
};

export default OpsPage;
