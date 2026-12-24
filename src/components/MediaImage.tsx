import { useState } from 'react';
import { CalendarDays } from 'lucide-react';

interface MediaImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function MediaImage({ src, alt, className = '', fallbackLabel }: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#1A1614] via-[#3A1E24] to-[#941C50] text-[#FFFCF4] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <CalendarDays className="w-8 h-8 mb-2 text-[#E6C792]" />
        <span className="font-display text-lg leading-snug">{fallbackLabel || alt}</span>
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
    />
  );
}
