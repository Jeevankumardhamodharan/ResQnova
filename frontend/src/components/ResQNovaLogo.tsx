import React from 'react';

interface LogoProps {
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
}

/**
 * Original ResQ-Nova SVG logo combining:
 * 1. Protective shield outer contour
 * 2. Location pin inner silhouette
 * 3. Stylized highway / road taper
 * 4. Emergency heartbeat (ECG) pulse line
 */
export const ResQNovaLogo: React.FC<LogoProps> = ({
  size = 36,
  showWordmark = false,
  subtitle,
}) => {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="ResQ-Nova logo"
        className="shrink-0"
      >
        {/* Protective shield */}
        <path
          d="M32 4L55 12.5V29.5C55 44.2 44.8 55.6 32 60C19.2 55.6 9 44.2 9 29.5V12.5L32 4Z"
          fill="#172033"
          stroke="#2563EB"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Inner location pin silhouette */}
        <path
          d="M32 13C24.8 13 19 18.8 19 26C19 35.1 32 49 32 49C32 49 45 35.1 45 26C45 18.8 39.2 13 32 13Z"
          fill="#0B1220"
          stroke="#06B6D4"
          strokeWidth="2.2"
        />
        {/* Road taper inside pin */}
        <path
          d="M27.5 41L30.2 31H33.8L36.5 41H27.5Z"
          fill="#1E293B"
          stroke="#475569"
          strokeWidth="0.9"
        />
        <path d="M32 33V35.2M32 37.3V39.6" stroke="#94A3B8" strokeWidth="1.2" strokeLinecap="round" />
        {/* Heartbeat pulse line */}
        <path
          d="M15 26H24L27.2 19.5L31.4 31L35.4 21.5L38.4 26H49"
          stroke="#EF4444"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <div className="leading-tight">
          <div className="font-bold tracking-tight text-base text-[var(--rn-text)]">
            ResQ<span className="text-[#06B6D4]">-Nova</span>
          </div>
          {subtitle && (
            <div className="text-[10px] font-medium uppercase tracking-wider text-[var(--rn-muted)]">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
