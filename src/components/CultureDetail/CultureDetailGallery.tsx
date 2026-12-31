'use client';

import CultureImageFallback from '@/components/Common/CultureImageFallback';
import PosterImage from '@/components/Common/PosterImage';
import SwipeCarousel from '@/components/Common/SwipeCarousel';
import { useDialogFocusTrap } from '@/hooks/useDialogFocusTrap';
import { useSwipeDismiss } from '@/hooks/useSwipeDismiss';
import { formatRegionName } from '@/i18n/koreanNames';
import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureDetail } from '@/types/culture';
import { POSTER_RATIO, isTallImage, recallImageRatio } from '@/utils/posterRatio';

import React, { useCallback, useEffect, useRef, useState } from 'react';

import Image from 'next/image';

import clsx from 'clsx';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';

interface CultureDetailGalleryProps {
  culture: FormattedCultureDetail;
  imageList: string[];
}

const OVERLAY_BUTTON =
  'flex min-h-11 min-w-11 items-center justify-center bg-black/75 px-3.5 text-[0.8125rem] font-bold text-white transition hover:bg-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-white active:scale-95';

const POSTER_SIZES = '(min-width: 1024px) 480px, (min-width: 480px) 448px, calc(100vw - 32px)';

const CultureDetailGallery = ({ culture, imageList }: CultureDetailGalleryProps) => {
  const { locale, t } = useI18n();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [failedFullImages, setFailedFullImages] = useState<Record<string, boolean>>({});
  const lightboxRef = useRef<HTMLDivElement>(null);
  const lightboxStageRef = useRef<HTMLDivElement>(null);
  const images = imageList.length > 0 ? imageList : [culture.mainImage];

  const isUsable = (url: string | undefined): url is string =>
    typeof url === 'string' && Boolean(url.trim()) && !failedImages[url] && !url.includes('/assets/images/logo');
  const ratioOf = (url: string | undefined) =>
    (url && (ratios[url] ?? recallImageRatio(url))) || POSTER_RATIO;

  const hasCultureImage = isUsable(images[currentIndex]);
  const isReading = isTallImage(ratioOf(images[currentIndex]));
  // Arrows leave the middle of a long sheet free for its text.
  const arrowPosition = isReading ? 'bottom-3' : 'top-1/2 -translate-y-1/2';
  // The first picture sizes the stage, so swiping never moves the page underneath.
  const stageRatio = isUsable(images[0]) ? ratioOf(images[0]) : POSTER_RATIO;

  useDialogFocusTrap(isLightboxOpen, lightboxRef, () => setIsLightboxOpen(false), '[data-dialog-close]');
  const swipeToClose = useSwipeDismiss('y', () => setIsLightboxOpen(false), lightboxStageRef);

  const handlePrevImage = useCallback(() => {
    if (imageList.length <= 1) return;
    setCurrentIndex(previous => (previous > 0 ? previous - 1 : imageList.length - 1));
  }, [imageList.length]);

  const handleNextImage = useCallback(() => {
    if (imageList.length <= 1) return;
    setCurrentIndex(previous => (previous < imageList.length - 1 ? previous + 1 : 0));
  }, [imageList.length]);

  useEffect(() => {
    if (!isLightboxOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      if (event.key === 'ArrowLeft') handlePrevImage();
      else handleNextImage();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNextImage, handlePrevImage, isLightboxOpen]);

  const markFailed = (url: string) => setFailedImages(current => ({ ...current, [url]: true }));

  const rememberRatio = (url: string, ratio: number) => setRatios(current => ({ ...current, [url]: ratio }));

  const renderFullSlide = (index: number) => {
    const url = images[index];
    if (!isUsable(url) || failedFullImages[url]) {
      return (
        <p className='absolute inset-0 grid place-items-center px-6 text-center text-sm text-zinc-300'>
          {t('사진을 불러오지 못했습니다.', 'This photo could not be loaded.')}
        </p>
      );
    }

    const isCurrent = index === currentIndex;
    const ratio = ratioOf(url);
    const picture = (
      <PosterImage
        src={url}
        alt={isCurrent ? culture.title : ''}
        fit='plain'
        unoptimized
        loading='eager'
        className='select-none'
        onRatio={nextRatio => rememberRatio(url, nextRatio)}
        onError={() => setFailedFullImages(current => ({ ...current, [url]: true }))}
      />
    );
    if (!isTallImage(ratio)) return <div className='absolute inset-4'>{picture}</div>;

    return (
      <div
        className='absolute inset-0 overflow-y-auto overscroll-y-contain px-4 pb-20 pt-2 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white'
        role='region'
        aria-label={t('긴 안내 이미지', 'Long information sheet')}
        tabIndex={isCurrent ? 0 : -1}
      >
        <div className='relative mx-auto w-full max-w-[40rem]' style={{ aspectRatio: 1 / ratio }}>
          {picture}
        </div>
      </div>
    );
  };

  const renderPosterSlide = (index: number) => {
    const url = images[index];
    if (!isUsable(url)) {
      return (
        <div className='absolute inset-x-4 inset-y-3 flex items-center justify-center'>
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
        </div>
      );
    }

    const ratio = ratioOf(url);
    const isLandscape = ratio < 1;
    const isCurrent = index === currentIndex;
    const isSheet = isTallImage(ratio);

    return (
      <>
        {/* Both layers ask for the same file, so the backdrop costs no extra request. */}
        <Image
          src={url}
          alt=''
          aria-hidden='true'
          fill
          sizes={POSTER_SIZES}
          loading='eager'
          className='scale-125 object-cover blur-2xl brightness-[0.65]'
        />
        {/* Landscape photos run edge to edge; posters keep a margin around them. */}
        <div className={clsx('absolute flex items-center justify-center', isLandscape ? 'inset-0' : 'inset-x-4 inset-y-3')}>
          {/* A long sheet shows its top at full width; the viewer has the rest. */}
          <div
            className={clsx(
              'relative max-h-full max-w-full cursor-zoom-in overflow-hidden',
              !isLandscape && 'rounded-[var(--radius-control)]'
            )}
            style={
              isSheet
                ? { width: '100%', height: '100%' }
                : { ...(isLandscape ? { width: '100%' } : { height: '100%' }), aspectRatio: 1 / ratio }
            }
            onClick={() => setIsLightboxOpen(true)}
            title={t('클릭하여 전체 포스터 크게 보기', 'View the full poster')}
          >
            <PosterImage
              src={url}
              alt={isCurrent ? culture.title : ''}
              fit={isSheet ? 'cover' : 'plain'}
              className={isSheet ? 'object-top' : undefined}
              sizes={POSTER_SIZES}
              loading='eager'
              fetchPriority={index === 0 ? 'high' : 'low'}
              onRatio={nextRatio => rememberRatio(url, nextRatio)}
              onError={() => markFailed(url)}
            />
          </div>
        </div>
      </>
    );
  };

  return (
    <>
      <div
        className='group relative w-full select-none overflow-hidden bg-[var(--color-surface-chip)] h-[clamp(19rem,min(100vw*var(--stage-ratio),92vw),24rem)] lg:h-[clamp(20rem,480px*var(--stage-ratio),40rem)] lg:rounded-[var(--radius-panel)]'
        style={{ '--stage-ratio': stageRatio } as React.CSSProperties}
      >
        <SwipeCarousel
          count={images.length}
          index={currentIndex}
          onIndexChange={setCurrentIndex}
          renderSlide={renderPosterSlide}
          label={t('행사 사진', 'Event photos')}
          className='size-full'
        />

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
              onClick={() => setCurrentIndex(index)}
              className={`relative size-14 shrink-0 overflow-hidden border transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] active:scale-95 ${
                currentIndex === index
                  ? 'border-2 border-[var(--color-brand-primary)]'
                  : 'border-[var(--color-detail-divider)] opacity-75 hover:opacity-100'
              }`}
              aria-label={t(`사진 ${index + 1} 선택`, `Show photo ${index + 1}`)}
            >
              <PosterImage src={imageUrl} alt='' sizes='56px' />
            </button>
          ))}
        </div>
      )}

      {isLightboxOpen && images.some(isUsable) && (
        <div
          ref={lightboxRef}
          role='dialog'
          aria-modal='true'
          aria-label={t('포스터 전체화면 크게 보기', 'Full-screen poster')}
          className='fixed inset-0 z-50 flex select-none flex-col bg-zinc-950'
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
            ref={lightboxStageRef}
            className='walk-on-dark relative min-h-0 flex-1 overflow-hidden'
            onClick={event => event.stopPropagation()}
            {...swipeToClose}
          >
            <SwipeCarousel
              count={images.length}
              index={currentIndex}
              onIndexChange={setCurrentIndex}
              label={t('전체화면 사진', 'Full-screen photos')}
              className='walk-swipe-full size-full'
              renderSlide={renderFullSlide}
            />
            {imageList.length > 1 && (
              <>
                <button
                  type='button'
                  onClick={handlePrevImage}
                  aria-label={t('이전 사진', 'Previous photo')}
                  className={`absolute left-3 flex size-11 items-center justify-center border border-white/15 bg-zinc-900/85 text-white transition hover:bg-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white active:scale-95 ${arrowPosition}`}
                >
                  <ChevronLeft className='size-6' strokeWidth={1.8} />
                </button>
                <button
                  type='button'
                  onClick={handleNextImage}
                  aria-label={t('다음 사진', 'Next photo')}
                  className={`absolute right-3 flex size-11 items-center justify-center border border-white/15 bg-zinc-900/85 text-white transition hover:bg-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white active:scale-95 ${arrowPosition}`}
                >
                  <ChevronRight className='size-6' strokeWidth={1.8} />
                </button>
              </>
            )}
          </div>

          <div className='pb-6 pt-2 text-center text-xs text-zinc-400'>
            {isReading
              ? t('위아래로 움직여 읽어 보세요', 'Scroll to read')
              : imageList.length > 1
              ? t(
                  '좌우로 밀어 사진을 넘기고, 아래로 밀면 닫힙니다',
                  'Swipe sideways for more photos, down to close'
                )
              : t(
                  '아래로 밀거나 닫기(X)를 누르면 상세 페이지로 돌아갑니다',
                  'Swipe down or press X to go back'
                )}
          </div>
        </div>
      )}
    </>
  );
};

export default React.memo(CultureDetailGallery);
