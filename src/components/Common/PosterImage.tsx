'use client';

import { POSTER_RATIO, isSmallCrop, rememberImageRatio } from '@/utils/posterRatio';

import { useState } from 'react';

import Image, { type ImageProps } from 'next/image';

import clsx from 'clsx';

interface PosterImageProps extends Omit<ImageProps, 'fill' | 'src' | 'onLoad'> {
  src: string;
  /**
   * `cover` crops. `plain` never crops. `backdrop` never crops and fills the rest of the frame with
   * a blurred copy. `smart` crops when little is lost and uses the backdrop otherwise.
   */
  fit?: 'cover' | 'plain' | 'backdrop' | 'smart';
  /** Height over width of the frame, read by `smart`. */
  frameRatio?: number;
  onRatio?: (ratio: number) => void;
}

/** Fills a positioned, clipping parent and shows a placeholder until the picture arrives. */
const PosterImage = ({
  src,
  alt,
  fit = 'cover',
  frameRatio = POSTER_RATIO,
  className,
  onRatio,
  onError,
  ...props
}: PosterImageProps) => {
  const [loaded, setLoaded] = useState<{ src: string; ratio: number } | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const ratio = loaded?.src === src ? loaded.ratio : null;
  const isCropped = fit === 'cover' || (fit === 'smart' && ratio !== null && isSmallCrop(ratio, frameRatio));
  const hasBackdrop = ratio !== null && !isCropped && fit !== 'plain';

  return (
    <>
      {ratio === null && failedSrc !== src && <span aria-hidden='true' className='walk-skeleton absolute inset-0' />}
      {/* The same file as the picture above it, so it costs no extra request. */}
      {hasBackdrop && (
        <Image {...props} src={src} alt='' aria-hidden='true' fill className='scale-125 object-cover blur-xl brightness-75' />
      )}
      <Image
        {...props}
        src={src}
        alt={alt}
        fill
        className={clsx(isCropped ? 'object-cover' : 'object-contain', className)}
        onLoad={event => {
          const { naturalWidth, naturalHeight } = event.currentTarget;
          const nextRatio = naturalWidth > 0 ? naturalHeight / naturalWidth : frameRatio;
          rememberImageRatio(src, nextRatio);
          setLoaded({ src, ratio: nextRatio });
          onRatio?.(nextRatio);
        }}
        onError={event => {
          setFailedSrc(src);
          onError?.(event);
        }}
      />
    </>
  );
};

export default PosterImage;
