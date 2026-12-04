import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Compass } from 'lucide-react';
import { resolveImage } from '../constants/images';

/**
 * Religion-neutral geometric brand emblem for MY RITUALS:
 * An open arch framing an inner radiance circle—representing welcome, unity, and tradition.
 */
export function BrandMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="12" fill="#A9563F" />
      <path
        d="M11 29V19C11 14.0294 15.0294 10 20 10C24.9706 10 29 14.0294 29 19V29"
        stroke="#FAF9F6"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="20" cy="20.5" r="4" stroke="#E9DCC5" strokeWidth="2" />
      <path d="M14 29H26" stroke="#E9DCC5" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Resilient editorial image component with graceful fallback container.
 */
export function EditorialImage({
  imageKey,
  alt,
  className = '',
}: {
  imageKey: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = resolveImage(imageKey);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#E9DCC5]/45 text-[#77746F] p-4 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Compass className="w-6 h-6 mb-1.5 text-[#A9563F]" />
        <span className="text-xs text-center font-medium line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}

/**
 * Real scannable QR code rendered to data URL via qrcode package.
 */
export function QRCodeDisplay({
  value,
  size = 132,
}: {
  value: string;
  size?: number;
}) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: {
        dark: '#292A28',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="bg-[#FAF9F6] border border-[#E9DCC5] rounded-xl flex items-center justify-center text-xs text-[#77746F] font-mono-tabular"
      >
        {value.slice(-6)}
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={`QR Ticket ${value}`}
      width={size}
      height={size}
      className="rounded-xl border border-[#E9DCC5] bg-white p-1.5"
    />
  );
}
