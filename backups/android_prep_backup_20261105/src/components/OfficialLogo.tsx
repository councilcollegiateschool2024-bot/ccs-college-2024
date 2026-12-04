import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';

interface OfficialLogoProps {
  size?: number;
  className?: string;
  showText?: boolean;
  textClassName?: string;
  variant?: 'full' | 'compact' | 'monochrome';
  customSrc?: string;
}

export const OfficialLogo: React.FC<OfficialLogoProps> = ({
  size = 48,
  className = '',
  showText = false,
  textClassName = '',
  customSrc,
}) => {
  const { customLogoUrl } = useSchool();
  const [imageFailed, setImageFailed] = useState<boolean>(false);

  // Active logo source: customSrc prop > customLogoUrl from context > public asset paths
  const activeLogoSrc = customSrc || customLogoUrl || '/assets/images/ccs_official_logo.jpg';

  return (
    <div className={`inline-flex items-center gap-2.5 sm:gap-3 ${className}`}>
      <div
        style={{ width: size, height: size }}
        className="relative flex-shrink-0 select-none flex items-center justify-center transition-transform hover:scale-105 duration-200"
      >
        {!imageFailed && activeLogoSrc ? (
          <img
            src={activeLogoSrc}
            alt="Council Collegiate School and College Official Logo"
            className="w-full h-full object-contain rounded-full drop-shadow-xs"
            onError={() => setImageFailed(true)}
          />
        ) : (
          /* Clean circular collegiate emblem fallback with school initials */
          <div
            style={{ width: size, height: size }}
            className="rounded-full bg-emerald-900 border-2 border-amber-400 text-amber-300 font-serif font-black flex flex-col items-center justify-center shadow-xs text-center"
          >
            <span style={{ fontSize: Math.max(10, size * 0.32) }} className="leading-none">
              CCS
            </span>
            <span style={{ fontSize: Math.max(7, size * 0.16) }} className="text-white font-mono mt-0.5 leading-none">
              2024
            </span>
          </div>
        )}
      </div>

      {showText && (
        <div className={`flex flex-col ${textClassName}`}>
          <div className="flex items-center gap-1.5">
            <span className="font-extrabold text-emerald-900 dark:text-emerald-400 tracking-tight text-base sm:text-lg leading-tight font-serif">
              CCS
            </span>
            <span className="text-[10px] sm:text-xs bg-amber-400 text-slate-950 font-bold px-1.5 py-0.5 rounded shadow-xs">
              Estd. 2024
            </span>
          </div>
          <span className="font-bold text-slate-900 dark:text-slate-100 text-xs sm:text-sm leading-tight">
            Council Collegiate School & College
          </span>
          <span className="text-[10px] sm:text-xs text-slate-600 font-medium leading-tight">
            কাউন্সিল বাজার, রানীশংকৈল, ঠাকুরগাঁও
          </span>
        </div>
      )}
    </div>
  );
};
