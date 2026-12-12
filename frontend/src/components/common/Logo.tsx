import React from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  variant?: 'light' | 'dark'; // 'light' = light text for dark bg, 'dark' = dark text for light bg
}

export const Logo: React.FC<LogoProps> = ({
  className = '',
  size = 'md',
  showTagline = false,
  variant = 'dark',
}) => {
  const iconSizes = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-11 h-11',
  };

  const textSizes = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
  };

  const primaryText = variant === 'light' ? 'text-white' : 'text-slate-900';
  const accentText = variant === 'light' ? 'text-rose-400' : 'text-brand-600';
  const taglineText = variant === 'light' ? 'text-slate-400' : 'text-slate-500';

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      {/* Rakt Setu SVG Icon: Deep-red blood drop bridged with a lifeline pulse */}
      <div
        className={`relative flex items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 via-brand-700 to-rose-700 text-white shadow-md shadow-brand-900/25 ring-1 ring-white/15 p-1.5 flex-shrink-0 ${iconSizes[size]}`}
      >
        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
          <path
            d="M12 2.2C12 2.2 5.6 9.6 5.6 14.6C5.6 18.1346 8.46538 21 12 21C15.5346 21 18.4 18.1346 18.4 14.6C18.4 9.6 12 2.2 12 2.2Z"
            fill="currentColor"
            fillOpacity="0.96"
          />
          <path
            d="M7.6 14.7H9.8L11.0 12.2L12.7 16.9L13.9 14.7H16.4"
            stroke="#FFFFFF"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9.6 9.2C10.1 8.1 11.0 6.8 11.6 6.0"
            stroke="#FECACA"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="flex flex-col leading-none">
        <span className={`font-black tracking-tight ${primaryText} ${textSizes[size]}`}>
          RAKT <span className={accentText}>SETU</span>
        </span>
        {showTagline && (
          <span className={`text-[10px] font-medium tracking-wide mt-0.5 hidden sm:block ${taglineText}`}>
            Connecting Lives, One Drop at a Time
          </span>
        )}
      </div>
    </div>
  );
};
