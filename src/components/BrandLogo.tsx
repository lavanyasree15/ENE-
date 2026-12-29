interface BrandLogoProps {
  className?: string;
  variant?: 'badge' | 'plain';
  alt?: string;
}

/**
 * Displays the ENE-Repeat flower emblem centered and cropped from the
 * supplied brand mark asset (/assets/aistudio/image_ec611f01.png).
 */
export function BrandLogo({
  className = 'w-8 h-8',
  variant = 'badge',
  alt = 'ENE-Repeat logo',
}: BrandLogoProps) {
  const isBadge = variant === 'badge';

  return (
    <span
      className={`relative inline-block overflow-hidden shrink-0 ${
        isBadge ? 'rounded-lg bg-white border border-[#C59E5B]/55' : ''
      } ${className}`}
    >
      <img
        src="/assets/aistudio/image_ec611f01.png"
        alt={alt}
        draggable={false}
        className={`absolute max-w-none select-none pointer-events-none ${
          isBadge
            ? 'w-[183.3%] h-[153.3%] -left-[28.3%] -top-[35%]'
            : 'w-[215.7%] h-[180.4%] -left-[42.2%] -top-[50%] mix-blend-multiply'
        }`}
      />
    </span>
  );
}
