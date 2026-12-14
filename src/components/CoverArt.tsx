import { Disc3 } from 'lucide-react';
import { useEffect, useState } from 'react';

interface CoverArtProps {
  src?: string;
  alt: string;
  accentColor?: string;
  sizeClass?: string;
  iconSize?: number;
  className?: string;
  isPlaying?: boolean;
}

export function CoverArt({
  src,
  alt,
  accentColor = '#FF5A1F',
  sizeClass = 'w-11 h-11',
  iconSize = 18,
  className = '',
  isPlaying = false,
}: CoverArtProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  const showFallback = !src || hasError;

  return (
    <div
      className={`relative overflow-hidden shrink-0 bg-[#17191E] border border-[#262A33] flex items-center justify-center ${sizeClass} ${className}`}
    >
      {!showFallback ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div
          className="w-full h-full flex items-center justify-center relative"
          style={{
            background: `radial-gradient(circle at 30% 25%, ${accentColor}33, #13161C 72%)`,
          }}
        >
          <Disc3
            size={iconSize}
            className={`text-zinc-300 transition-transform duration-700 ${
              isPlaying ? 'animate-[spin_8s_linear_infinite]' : ''
            }`}
          />
        </div>
      )}
    </div>
  );
}
