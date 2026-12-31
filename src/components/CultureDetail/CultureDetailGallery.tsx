'use client';

import CultureImageFallback from '@/components/Common/CultureImageFallback';
import { useDialogFocusTrap } from '@/hooks/useDialogFocusTrap';
import { formatRegionName } from '@/i18n/koreanNames';
import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureDetail } from '@/types/culture';

import React, { useCallback, useEffect, useRef, useState } from 'react';

import Image from 'next/image';

import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';

interface CultureDetailGalleryProps {
  culture: FormattedCultureDetail;
  imageList: string[];
}

/** Height over width of a standard Korean event poster (A series paper). */
const POSTER_RATIO = 1.41;

const OVERLAY_BUTTON =
  'flex min-h-11 min-w-11 items-center justify-center bg-black/75 px-3.5 text-[0.8125rem] font-bold text-white transition hover:bg-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-white active:scale-95';

const CultureDetailGallery = ({ culture, imageList }: CultureDetailGalleryProps) => {
  const { locale, t } = useI18n();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);
  const [imageRatio, setImageRatio] = useState(POSTER_RATIO);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const lightboxRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const currentImageUrl = imageList[currentIndex] || culture.mainImage;
  const hasCultureImage =
    typeof currentImageUrl === 'string' &&
    Boolean(currentImageUrl.trim()) &&
    !imageFailed &&
    !currentImageUrl.includes('/assets/images/logo');

  const isLandscape = imageRatio < 1;

  useDialogFocusTrap(isLightboxOpen, lightboxRef, () => setIsLightboxOpen(false), '[data-dialog-close]');

  const handlePrevImage = useCallback(() => {
    if (imageList.length <= 1) return;
    setCurrentIndex(previous => (previous > 0 ? previous - 1 : imageList.length - 1));
    setImageFailed(false);
  }, [imageList.length]);

  const handleNextImage = useCallback(() => {
    if (imageList.length <= 1) return;
    setCurrentIndex(previous => (previous < imageList.length - 1 ? previous + 1 : 0));
    setImageFailed(false);
  }, [imageList.length]);

  const handleTouchStart = useCallback((event: React.TouchEvent) => {
    touchStartX.current = event.touches[0].clientX;
    touchStartY.current = event.touches[0].clientY;
  }, []);

  const handleTouchEnd = useCallback(
    (event: React.TouchEvent) => {
      if (touchStartX.current === null || touchStartY.current === null) return;
      const deltaX = event.changedTouches[0].clientX - touchStartX.current;
      const deltaY = event.changedTouches[0].clientY - touchStartY.current;

      if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 35) {
        if (deltaX < 0) handleNextImage();
        else handlePrevImage();
      }
      touchStartX.current = null;
      touchStartY.current = null;
    },
    [handleNextImage, handlePrevImage]
  );

  useEffect(() => {
    if (!isLightboxOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') handlePrevImage();
      if (event.key === 'ArrowRight') handleNextImage();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNextImage, handlePrevImage, isLightboxOpen]);

  const posterSizes = '(min-width: 1024px) 480px, (min-width: 480px) 448px, calc(100vw - 32px)';
  // Both layers ask for the same file, so the backdrop costs no extra request.
  const posterBox = isLandscape ? { width: '100%' } : { height: '100%' };

  return (
    <>
      <div
        className='group relative isolate h-[clamp(18rem,92vw,24rem)] w-full select-none overflow-hidden bg-[var(--color-surface-chip)] lg:h-[40rem] lg:rounded-[var(--radius-panel)]'
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {hasCultureImage && (
          <Image
            src={currentImageUrl}
            alt=''
            aria-hidden='true'
            fill
            sizes={posterSizes}
            className='-z-10 scale-125 object-cover blur-2xl brightness-[0.65]'
          />
        )}

        <div className='absolute inset-x-4 inset-y-3 flex items-center justify-center'>
          {hasCultureImage ? (
            <div
              className='relative max-h-full max-w-full cursor-zoom-in overflow-hidden rounded-[var(--radius-control)]'
              style={{ ...posterBox, aspectRatio: 1 / imageRatio }}
              onClick={() => setIsLightboxOpen(true)}
              title={t('클릭하여 전체 포스터 크게 보기', 'View the full poster')}
            >
              <Image
                src={currentImageUrl}
                alt={culture.title}
                fill
                sizes={posterSizes}
                className='object-contain transition-opacity duration-200'
                loading='eager'
                fetchPriority={currentIndex === 0 ? 'high' : 'auto'}
                onLoad={event => {
                  const { naturalWidth, naturalHeight } = event.currentTarget;
                  if (naturalWidth > 0) setImageRatio(naturalHeight / naturalWidth);
                }}
                onError={() => setImageFailed(true)}
              />
            </div>
          ) : (
            <div
              className='relative h-full max-w-full overflow-hidden rounded-[var(--radius-control)]'
              style={{ aspectRatio: 1 / POSTER_RATIO }}
            >
              <CultureImageFallback
                title={culture.title}
                classification={culture.classification}
                details={[culture.displayDate, formatRegionName(culture.guName, locale)]}
              />
            </div>
          )}
        </div>

        {hasCultureImage && (
          <button
            type='button'
            onClick={() => setIsLightboxOpen(true)}
            aria-label={t('포스터 크게 보기', 'View full poster')}
            className={`walk-pill absolute bottom-3 left-3 ${OVERLAY_BUTTON} gap-1.5`}
          >
            <Maximize2 aria-hidden='true' className='size-3.5' strokeWidth={2} />
            <span>{t('크게 보기', 'Full poster')}</span>
          </button>
        )}

        {imageList.length > 1 && (
          <>
            {/* Phones swipe or tap the counter; wide screens get arrows and thumbnails. */}
            <button
              type='button'
              onClick={handleNextImage}
              aria-label={t(`다음 사진 보기 (${currentIndex + 1} / ${imageList.length})`, `Next photo (${currentIndex + 1} / ${imageList.length})`)}
              className={`walk-pill absolute bottom-3 right-3 ${OVERLAY_BUTTON} tabular-nums lg:hidden`}
            >
              {currentIndex + 1} / {imageList.length}
            </button>
            <button
              type='button'
              onClick={handlePrevImage}
              aria-label={t('이전 사진 보기', 'Previous photo')}
              className={`walk-pill absolute left-3 top-1/2 -translate-y-1/2 ${OVERLAY_BUTTON} max-lg:hidden`}
            >
              <ChevronLeft className='size-4' strokeWidth={1.8} />
            </button>
            <button
              type='button'
              onClick={handleNextImage}
              aria-label={t('다음 사진 보기', 'Next photo')}
              className={`walk-pill absolute right-3 top-1/2 -translate-y-1/2 ${OVERLAY_BUTTON} max-lg:hidden`}
            >
              <ChevronRight className='size-4' strokeWidth={1.8} />
            </button>
          </>
        )}
      </div>

      {imageList.length > 1 && (
        <div
          className='mt-2 hidden gap-2 overflow-x-auto pb-1 lg:flex'
          aria-label={t('추가 사진 목록', 'More photos')}
        >
          {imageList.map((imageUrl, index) => (
            <button
              type='button'
              key={`${imageUrl}-${index}`}
              onClick={() => {
                setCurrentIndex(index);
                setImageFailed(false);
              }}
              className={`relative size-14 shrink-0 overflow-hidden border transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] active:scale-95 ${
                currentIndex === index
                  ? 'border-2 border-[var(--color-brand-primary)]'
                  : 'border-[var(--color-detail-divider)] opacity-75 hover:opacity-100'
              }`}
              aria-label={t(`사진 ${index + 1} 선택`, `Show photo ${index + 1}`)}
            >
              <Image src={imageUrl} alt='' fill sizes='56px' className='object-cover' />
            </button>
          ))}
        </div>
      )}

      {isLightboxOpen && hasCultureImage && (
        <div
          ref={lightboxRef}
          role='dialog'
          aria-modal='true'
          aria-label={t('포스터 전체화면 크게 보기', 'Full-screen poster')}
          className='fixed inset-0 z-50 flex select-none flex-col bg-zinc-950/95'
          onClick={() => setIsLightboxOpen(false)}
        >
          <div
            className='flex h-14 shrink-0 items-center justify-between px-4 text-white sm:px-6'
            onClick={event => event.stopPropagation()}
          >
            <div className='flex items-center gap-2'>
              <span className='text-xs font-medium tabular-nums text-zinc-300'>
                {imageList.length > 1
                  ? `${currentIndex + 1} / ${imageList.length}`
                  : t('원본 포스터', 'Original poster')}
              </span>
              <span className='hidden text-xs text-zinc-400 sm:inline'>
                {t('클릭 또는 ESC 키로 닫기', 'Click or press Esc to close')}
              </span>
            </div>
            <button
              type='button'
              onClick={() => setIsLightboxOpen(false)}
              aria-label={t('확대 보기 닫기', 'Close full view')}
              data-dialog-close
              className='flex size-11 items-center justify-center text-zinc-300 transition hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white active:scale-95'
            >
              <X className='size-5' strokeWidth={1.8} />
            </button>
          </div>

          <div
            className='relative flex flex-1 items-center justify-center overflow-hidden p-4'
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onClick={event => event.stopPropagation()}
          >
            <Image
              src={currentImageUrl}
              alt={culture.title}
              fill
              unoptimized
              className='select-none object-contain'
              priority
            />
            {imageList.length > 1 && (
              <>
                <button
                  type='button'
                  onClick={handlePrevImage}
                  aria-label={t('이전 사진', 'Previous photo')}
                  className='absolute left-3 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center border border-white/15 bg-zinc-900/85 text-white transition hover:bg-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white active:scale-95'
                >
                  <ChevronLeft className='size-6' strokeWidth={1.8} />
                </button>
                <button
                  type='button'
                  onClick={handleNextImage}
                  aria-label={t('다음 사진', 'Next photo')}
                  className='absolute right-3 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center border border-white/15 bg-zinc-900/85 text-white transition hover:bg-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white active:scale-95'
                >
                  <ChevronRight className='size-6' strokeWidth={1.8} />
                </button>
              </>
            )}
          </div>

          <div className='pb-6 pt-2 text-center text-xs text-zinc-400'>
            {imageList.length > 1
              ? t(
                  '좌우로 밀거나 키보드 방향키로 사진을 넘길 수 있습니다',
                  'Swipe or use the arrow keys to change photos'
                )
              : t(
                  '화면 빈 곳을 탭하거나 닫기(X)를 누르면 상세 페이지로 돌아갑니다',
                  'Tap outside the photo or press X to go back'
                )}
          </div>
        </div>
      )}
    </>
  );
};

export default React.memo(CultureDetailGallery);
