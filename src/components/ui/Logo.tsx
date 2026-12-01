import React from 'react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showBadge?: boolean;
  className?: string;
  onClick?: () => void;
}

export const Logo: React.FC<LogoProps> = ({
  size = 'md',
  showBadge = true,
  className = '',
  onClick,
}) => {
  const iconSize = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-xl';
  const svgSize = size === 'sm' ? 18 : size === 'lg' ? 24 : 20;

  return (
    <div
      onClick={onClick}
      className={`inline-flex items-center gap-2.5 select-none ${onClick ? 'cursor-pointer group' : ''} ${className}`}
    >
      {/* Brand Emblem in #f54900 */}
      <div
        className={`${iconSize} relative rounded-2xl bg-[#f54900] flex items-center justify-center text-white shadow-md shadow-[#f54900]/25 ${
          onClick ? 'group-hover:shadow-lg group-hover:shadow-[#f54900]/35 group-hover:scale-105 transition-all duration-200' : ''
        }`}
      >
        <svg
          width={svgSize}
          height={svgSize}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.9" />
          <ellipse cx="12" cy="12" rx="4" ry="8.5" stroke="currentColor" strokeWidth="1.7" />
          <path d="M3.8 12H20.2" stroke="currentColor" strokeWidth="1.7" />
          <path d="M5.4 7.8H18.6" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.85" />
          <path d="M5.4 16.2H18.6" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.85" />
        </svg>
      </div>

      {/* Brand Wordmark */}
      <div className="flex flex-col leading-tight">
        <div className="flex items-center gap-1.5">
          <span className={`${textSize} font-semibold tracking-tight text-stone-900`}>
            Nomad<span className="text-[#f54900]">OS</span>
          </span>
          {showBadge && (
            <span className="px-1.5 py-0.5 rounded-md bg-[#fff3ed] border border-[#f54900]/20 text-[#c23900] text-[10px] font-semibold uppercase tracking-wider">
              2026
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
