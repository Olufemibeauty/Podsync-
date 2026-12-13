import React from 'react';

interface DailyMotivationIconProps {
  primaryColor: string;
  secondaryColor: string;
  size?: number;
  variant?: 'inline' | 'badge';
  shape?: 'squircle' | 'circle';
  className?: string;
}

/**
 * Bespoke dual-tone Morning Horizon / Compass Sun mark for Daily Motivation.
 * Matches PodSync's crisp geometric SVG language and palette system.
 */
export const DailyMotivationIcon: React.FC<DailyMotivationIconProps> = ({
  primaryColor,
  secondaryColor,
  size = 20,
  variant = 'inline',
  shape = 'squircle',
  className = '',
}) => {
  if (variant === 'badge') {
    const radiusClass = shape === 'circle' ? 'rounded-full' : 'rounded-xl';
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center ${radiusClass} border border-slate-200/80 dark:border-slate-700/70 bg-white dark:bg-[#1C2420] shadow-xs ${className}`}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <svg
          width={Math.round(size * 0.62)}
          height={Math.round(size * 0.62)}
          viewBox="0 0 24 24"
          fill="none"
        >
          {/* Radiant upper horizon arc */}
          <path
            d="M4.5 15.5A7.5 7.5 0 0 1 19.5 15.5"
            stroke={secondaryColor}
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeDasharray="2.2 3.2"
          />
          {/* Rising sun disc */}
          <path
            d="M7.5 15.5A4.5 4.5 0 0 1 16.5 15.5Z"
            fill={primaryColor}
          />
          {/* Horizon baseline */}
          <path
            d="M3.5 18.25H20.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            className="text-slate-700 dark:text-slate-200"
          />
          {/* Zenith ray */}
          <path
            d="M12 3.5V5.75"
            stroke={primaryColor}
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Diagonal dawn rays */}
          <path
            d="M6.2 6.6L7.7 8.1M17.8 6.6L16.3 8.1"
            stroke={secondaryColor}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path
        d="M4.5 15.5A7.5 7.5 0 0 1 19.5 15.5"
        stroke={secondaryColor}
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeDasharray="2.2 3.2"
      />
      <path
        d="M7.5 15.5A4.5 4.5 0 0 1 16.5 15.5Z"
        fill={primaryColor}
      />
      <path
        d="M3.5 18.25H20.5"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
      />
      <path
        d="M12 3.5V5.75"
        stroke={primaryColor}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M6.2 6.6L7.7 8.1M17.8 6.6L16.3 8.1"
        stroke={secondaryColor}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
};
