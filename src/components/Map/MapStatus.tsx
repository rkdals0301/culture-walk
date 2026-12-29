'use client';

import { type Translate, getTranslate } from '@/i18n/locale';
import { useI18n } from '@/i18n/useI18n';
import type { KakaoMapsSdkErrorCode } from '@/utils/kakaoMapsSdk';

import { AlertCircle } from 'lucide-react';

export type MapStatusKind = 'map-error' | 'api-error';

interface MapStatusCopy {
  title: string;
  detail: string;
  retryLabel?: string;
  continueLabel?: string;
}

export const getMapStatusCopy = (
  kind: MapStatusKind,
  code?: KakaoMapsSdkErrorCode,
  t: Translate = getTranslate('ko')
): MapStatusCopy => {
  if (kind === 'api-error') {
    return {
      title: t('행사 데이터를 불러오지 못했습니다.', 'We could not load the events.'),
      detail: t(
        '잠시 후 다시 시도하거나 목록에서 데이터를 다시 불러와 주세요.',
        'Please try again shortly, or reload from the list.'
      ),
      retryLabel: t('다시 불러오기', 'Reload'),
    };
  }

  const detailByCode: Record<KakaoMapsSdkErrorCode | 'default', string> = {
    'missing-key': t(
      'Kakao Maps 앱 키가 설정되지 않았습니다. 행사 목록은 계속 이용할 수 있습니다.',
      'The map key is not set up. You can still use the event list.'
    ),
    'invalid-key': t(
      'Kakao Maps 앱 키 형식이 올바르지 않습니다. 설정을 확인한 뒤 다시 시도해 주세요.',
      'The map key is not valid. Check the settings and try again.'
    ),
    network: t(
      'Kakao Maps SDK 네트워크 요청에 실패했습니다. 네트워크를 확인한 뒤 다시 시도해 주세요.',
      'The map could not be downloaded. Check your connection and try again.'
    ),
    timeout: t(
      'Kakao Maps SDK 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.',
      'The map took too long to respond. Please try again shortly.'
    ),
    'sdk-error': t(
      'Kakao Maps SDK를 초기화하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      'The map could not start. Please try again shortly.'
    ),
    default: t(
      '지도를 초기화하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      'The map could not start. Please try again shortly.'
    ),
  };

  return {
    title: t('지도를 불러오지 못했습니다.', 'We could not load the map.'),
    detail: detailByCode[code ?? 'default'],
    retryLabel: t('다시 시도', 'Try again'),
    continueLabel: t('목록으로 계속 보기', 'Continue with the list'),
  };
};

interface MapStatusProps {
  kind: MapStatusKind;
  code?: KakaoMapsSdkErrorCode;
  message?: string;
  onRetry?: () => void;
  onContinueWithList?: () => void;
}

const MapStatus = ({ kind, code, message, onRetry, onContinueWithList }: MapStatusProps) => {
  const { t } = useI18n();
  const copy = getMapStatusCopy(kind, code, t);

  return (
    <div
      className='status-callout status-callout-shell flex size-full items-center justify-center p-4 sm:p-6'
      data-status={kind}
      role='alert'
    >
      <div className='status-callout-card w-full max-w-xl p-5 text-[var(--color-text-primary)] sm:p-7'>
        <div className='status-callout-icon' aria-hidden='true'>
          <AlertCircle className='size-6' strokeWidth={2} />
        </div>
        <div className='min-w-0'>
          <h2 className='mt-4 text-xl font-bold tracking-tight sm:text-2xl'>{copy.title}</h2>
          <p className='mt-2 text-sm leading-6 text-[var(--color-text-secondary)]'>{message ?? copy.detail}</p>
          {(onRetry || onContinueWithList) && (
            <div className='mt-6 flex flex-wrap gap-2'>
              {onRetry && copy.retryLabel && (
                <button
                  type='button'
                  onClick={onRetry}
                  className='inline-flex min-h-11 items-center bg-[var(--color-brand-primary)] px-4 text-sm font-semibold text-[var(--color-brand-on-primary)] transition hover:bg-[var(--color-brand-hover)] active:bg-[var(--color-brand-active)]'
                >
                  {copy.retryLabel}
                </button>
              )}
              {onContinueWithList && copy.continueLabel && (
                <button
                  type='button'
                  onClick={onContinueWithList}
                  className='soft-chip inline-flex min-h-11 items-center px-4 text-sm font-semibold transition hover:bg-[var(--color-interactive-hover)] active:bg-[var(--color-interactive-active)]'
                >
                  {copy.continueLabel}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MapStatus;
