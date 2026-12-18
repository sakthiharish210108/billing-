'use client';

import { useDomainTheme } from '@/components/ThemeContext';
import { DEFAULT_LOGO_URL } from '@/lib/theme';

export default function BrandLogo({
  size = 'md',
  className = '',
  previewUrl,
  previewShape,
  previewFit,
}) {
  const { theme } = useDomainTheme();
  const src = previewUrl || theme?.logoUrl || DEFAULT_LOGO_URL;
  const shape = previewShape || theme?.logoShape || 'circle';
  const fit = previewFit || theme?.logoFit || 'cover';

  const sizeClass =
    size === 'lg'
      ? 'h-24 w-24'
      : size === 'sm'
        ? 'h-10 w-10'
        : 'h-12 w-12';

  const shapeClass =
    shape === 'square'
      ? 'rounded-lg'
      : shape === 'rounded'
        ? 'rounded-2xl'
        : 'rounded-full';

  const fitClass =
    fit === 'contain'
      ? 'object-contain p-1'
      : 'object-cover object-center scale-[1.03]';

  return (
    <div
      className={`relative overflow-hidden bg-[#08080b] border-2 border-amber-400/60 shadow-lg shrink-0 ${sizeClass} ${shapeClass} ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt="Glory Bible Logo"
        className={`h-full w-full ${fitClass}`}
      />
    </div>
  );
}
