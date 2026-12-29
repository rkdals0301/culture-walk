import InfoPageShell from '@/components/Info/InfoPageShell';
import { type Locale, getTranslate } from '@/i18n/locale';
import { createLanguageAlternates, createPageSocialMetadata } from '@/utils/siteMetadata';

import type { Metadata } from 'next';

import { ArrowUpRight, Clock, FileText, Link2, Mail, MapPin } from 'lucide-react';

const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || 'rkdals0301@naver.com';

export const createContactMetadata = (locale: Locale): Metadata => {
  const t = getTranslate(locale);
  const title = t('문의 | 문화산책', 'Contact | CultureWalk');
  const description = t(
    '문화산책 서비스 오류, 데이터 수정, 광고 및 개인정보 관련 문의 방법을 안내합니다.',
    'How to report wrong event information, problems with the site, or privacy questions.'
  );

  return {
    title: t('문의', 'Contact'),
    description,
    alternates: createLanguageAlternates('/contact', locale),
    ...createPageSocialMetadata({
      title,
      description,
      path: '/contact',
      imageAlt: t('문화산책 문의 안내', 'Contact CultureWalk'),
      locale,
    }),
  };
};

const ContactPage = ({ locale }: { locale: Locale }) => {
  const t = getTranslate(locale);
  const CONTACT_TOPICS = [
    {
      title: t('행사 정보 오류', 'Wrong event information'),
      detail: t('위치, 일정, 링크가 실제 안내와 다를 때', 'A place, date or link does not match the official notice'),
    },
    {
      title: t('서비스 이용 문제', 'Problems with the site'),
      detail: t('검색이나 지도에서 예상과 다르게 동작할 때', 'Search or the map does not work as expected'),
    },
    {
      title: t('정책 관련 문의', 'Policies'),
      detail: t('개인정보, 광고, 사이트 운영에 대해 궁금할 때', 'Questions about privacy, ads or how the site is run'),
    },
    {
      title: t('개선 제안', 'Suggestions'),
      detail: t('더 편하게 행사 정보를 찾는 방법을 제안하고 싶을 때', 'Ideas, including better English translations'),
    },
  ];

  const MESSAGE_CHECKLIST = [
    {
      icon: Link2,
      title: t('페이지 주소', 'Page address'),
      detail: t('문제가 발생한 화면의 주소', 'The link to the page with the problem'),
    },
    {
      icon: MapPin,
      title: t('행사명과 지역', 'Event and area'),
      detail: t('관련된 행사의 이름과 지역', 'The name of the event and where it is'),
    },
    {
      icon: FileText,
      title: t('문제 내용', 'What is wrong'),
      detail: t('어떤 정보가 다르게 보이는지', 'Which information looks wrong'),
    },
    {
      icon: Clock,
      title: t('발생한 시간', 'When it happened'),
      detail: t('문제를 확인한 대략적인 시각', 'Roughly when you saw it'),
    },
  ];

  return (
    <InfoPageShell
      title={t('행사 정보가 다르면 알려주세요.', 'Tell us if something is wrong.')}
      description={t(
        '문화산책 이용 중 발견한 오류, 행사 정보 수정 요청, 개인정보 및 광고 관련 문의를 메일로 보내주세요.',
        'Email us about errors, event corrections, privacy or advertising. English is fine.'
      )}
    >
      <div className='info-contact-layout'>
        <section className='info-contact-topics' aria-labelledby='contact-topics-title'>
          <div className='info-section-header'>
            <h2 id='contact-topics-title' className='info-section-heading'>
              {t('이런 내용을 확인합니다.', 'What we can help with')}
            </h2>
            <p className='info-section-lede'>
              {t(
                '아래 항목에 해당하는 내용을 확인합니다. 행사 정보는 공식 안내와 함께 보내주시면 더 정확하게 살펴볼 수 있습니다.',
                'For event corrections, a link to the official notice helps us check faster.'
              )}
            </p>
          </div>
          <dl className='info-topic-list'>
            {CONTACT_TOPICS.map(topic => (
              <div key={topic.title} className='info-topic-item'>
                <dt>{topic.title}</dt>
                <dd>{topic.detail}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className='info-contact-card' aria-labelledby='contact-checklist-title'>
          <div className='info-contact-card-heading'>
            <span className='info-contact-card-icon'>
              <Mail aria-hidden='true' className='size-[1.15rem]' strokeWidth={1.8} />
            </span>
            <h2 id='contact-checklist-title'>{t('메일로 알려주세요.', 'Send us an email')}</h2>
          </div>
          <p className='info-contact-card-lede'>
            {t('아래 정보가 있으면 문제를 더 정확하게 확인할 수 있습니다.', 'These details help us find the problem.')}
          </p>
          <ul className='info-checklist'>
            {MESSAGE_CHECKLIST.map(({ icon: Icon, title, detail }) => (
              <li key={title} className='info-checklist-item'>
                <span className='info-checklist-icon'>
                  <Icon aria-hidden='true' className='size-4' strokeWidth={1.8} />
                </span>
                <span>
                  <strong>{title}</strong>
                  <span>{detail}</span>
                </span>
              </li>
            ))}
          </ul>
          <a href={`mailto:${CONTACT_EMAIL}`} className='info-mail-action group'>
            <span className='info-mail-action-copy'>
              <span className='info-mail-action-label'>{t('문의 메일', 'Email')}</span>
              <span>{CONTACT_EMAIL}</span>
            </span>
            <ArrowUpRight
              aria-hidden='true'
              className='info-mail-action-arrow transition-transform duration-200 group-hover:-translate-y-1 group-hover:translate-x-1'
              strokeWidth={1.8}
            />
          </a>
        </section>
      </div>

      <section className='info-source-note' aria-labelledby='contact-source-title'>
        <span className='info-source-icon'>
          <FileText aria-hidden='true' className='size-4' strokeWidth={1.8} />
        </span>
        <div>
          <h2 id='contact-source-title'>{t('데이터 출처 안내', 'Where the data comes from')}</h2>
          <p>
            {t(
              '문화산책의 행사 정보는 한국관광공사 TourAPI, 서울특별시 열린데이터광장, (재)예술경영지원센터 공연예술통합전산망(www.kopis.or.kr), 대구문화예술진흥원 공개 데이터를 기반으로 구성됩니다. 행사 취소, 시간 변경, 예약 마감은 원천 기관에서 먼저 반영될 수 있으므로 실제 방문 전 공식 상세 페이지를 확인해 주세요.',
              'Event information is based on public data from the Korea Tourism Organization, the Seoul Open Data Plaza, KOPIS (Korea Arts Management Service, www.kopis.or.kr) and the Daegu Foundation for Culture and Arts. Cancellations and changes may appear on the official page first, so please check it before you go.'
            )}
          </p>
        </div>
      </section>
    </InfoPageShell>
  );
};

export default ContactPage;
