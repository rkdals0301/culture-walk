'use client';

import type { Translate } from '@/i18n/locale';
import { useI18n } from '@/i18n/useI18n';
import type { CultureAccessibilityField, FormattedCultureDetail } from '@/types/culture';

type LabelledField = [field: CultureAccessibilityField, label: string];

const getGroups = (t: Translate): Array<{ title: string; fields: LabelledField[] }> => [
  {
    title: t('휠체어·이동', 'Wheelchair and mobility'),
    fields: [
      ['route', t('접근로', 'Approach')],
      ['exit', t('출입 통로', 'Entrance')],
      ['elevator', t('엘리베이터', 'Elevator')],
      ['restroom', t('화장실', 'Restroom')],
      ['parking', t('주차', 'Parking')],
      ['publictransport', t('대중교통', 'Transit')],
      ['wheelchair', t('휠체어', 'Wheelchairs')],
      ['auditorium', t('관람석', 'Seating')],
      ['ticketoffice', t('매표소', 'Ticket office')],
      ['promotion', t('안내 자료', 'Leaflets')],
      ['handicapetc', t('기타', 'Other')],
    ],
  },
  {
    title: t('시각장애', 'Vision'),
    fields: [
      ['braileblock', t('점자블록', 'Tactile paving')],
      ['guidesystem', t('유도 안내', 'Guidance')],
      ['helpdog', t('보조견', 'Guide dogs')],
      ['guidehuman', t('안내 요원', 'Staff help')],
      ['audioguide', t('음성 안내', 'Audio guide')],
      ['bigprint', t('큰 글자', 'Large print')],
      ['brailepromotion', t('점자 자료', 'Braille')],
      ['blindhandicapetc', t('기타', 'Other')],
    ],
  },
  {
    title: t('청각장애', 'Hearing'),
    fields: [
      ['signguide', t('수어 안내', 'Sign language')],
      ['videoguide', t('자막 영상', 'Captions')],
      ['hearinghandicapetc', t('기타', 'Other')],
    ],
  },
  {
    title: t('영유아 동반', 'Babies and toddlers'),
    fields: [
      ['stroller', t('유아차', 'Strollers')],
      ['lactationroom', t('수유실', 'Nursing room')],
      ['babysparechair', t('유아 의자', 'High chairs')],
      ['infantsfamilyetc', t('기타', 'Other')],
    ],
  },
];

interface AccessibilityInfoProps {
  culture: FormattedCultureDetail;
  /** The map panel is narrow and shows the section only when there is something in it. */
  compact?: boolean;
}

/** Shows the registered text as it is. What is not registered is never presented as available or unavailable. */
const AccessibilityInfo = ({ culture, compact = false }: AccessibilityInfoProps) => {
  const { locale, t } = useI18n();
  const { accessibility } = culture;
  if (!accessibility && compact) return null;

  const groups = getGroups(t)
    .map(({ title, fields }) => ({
      title,
      items: fields.flatMap(([field, label]) => {
        const text = accessibility?.fields[field];
        return text ? [{ field, label, text }] : [];
      }),
    }))
    .filter(({ items }) => items.length > 0);

  return (
    <section
      className={
        compact
          ? 'border-t border-[var(--color-detail-divider)] pt-4'
          : 'mt-12 border-t-2 border-[var(--color-border-strong)] pt-7 sm:mt-14 sm:pt-8'
      }
    >
      <h2
        className={`${compact ? 'text-xl tracking-[-0.03em]' : 'text-2xl tracking-[-0.035em]'} font-extrabold text-[var(--color-text-primary)]`}
      >
        {t('무장애 정보', 'Accessibility')}
      </h2>

      <p className='mt-2 max-w-[68ch] text-sm leading-relaxed text-[var(--color-text-secondary)]'>
        {!accessibility ? (
          t(
            '아직 등록된 정보가 없습니다. 이용할 수 없다는 뜻은 아니니, 필요한 시설은 방문 전에 주최 측에 확인해 주세요.',
            'Nothing is registered for this event yet. That does not mean it is inaccessible, so please ask the organizer about what you need before you go.'
          )
        ) : (
          <>
            {accessibility.basis === 'venue' ? (
              <>
                {t('행사장인 ', 'This describes the venue, ')}
                <strong lang='ko' className='font-bold text-[var(--color-text-primary)]'>
                  {accessibility.placeName}
                </strong>
                {t(
                  '의 평소 시설 정보입니다. 행사 구역은 다를 수 있으니 방문 전에 확인해 주세요.',
                  ', on ordinary days. The event area may differ, so please check before you go.'
                )}
              </>
            ) : (
              t(
                '이 행사에 등록된 정보입니다. 현장 사정에 따라 다를 수 있으니 방문 전에 확인해 주세요.',
                'This is registered for the event itself. Conditions can change, so please check before you go.'
              )
            )}
            {locale === 'en' && ' Details are in Korean, as registered.'}
          </>
        )}
      </p>

      {groups.map(({ title, items }) => (
        <div key={title} className='mt-5'>
          <h3 className='text-base font-bold text-[var(--color-text-primary)]'>{title}</h3>
          <dl className='mt-2 border-t border-[var(--color-detail-divider)] text-sm leading-6 sm:text-[0.9375rem]'>
            {items.map(({ field, label, text }) => (
              <div
                key={field}
                className='grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 border-b border-[var(--color-detail-divider)] py-2.5'
              >
                <dt className='text-[var(--color-text-secondary)]'>{label}</dt>
                <dd
                  lang='ko'
                  className='min-w-0 whitespace-pre-line break-words font-medium text-[var(--color-text-primary)]'
                >
                  {text}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}

      {accessibility && (
        <p className='mt-3 text-sm text-[var(--color-text-secondary)]'>
          {t(
            '적혀 있지 않은 항목은 확인된 정보가 없는 것입니다. 출처: 한국관광공사 무장애 여행정보',
            'Anything not listed is unknown, not unavailable. Source: Korea Tourism Organization barrier-free travel data'
          )}
        </p>
      )}
    </section>
  );
};

export default AccessibilityInfo;
