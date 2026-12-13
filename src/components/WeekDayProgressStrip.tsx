import React from 'react';
import { parseDateKey } from '../lib/gamification';
import { DailyLog, RingPalette } from '../types/habit';

interface WeekDayProgressStripProps {
  weekDateKeys: string[];
  selectedDateKey: string;
  logsByDate: Record<string, DailyLog>;
  palette: RingPalette;
  variant?: 'desktop' | 'mobile';
  onSelectDate: (dateKey: string) => void;
}

const RING_RADIUS = 8.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const WeekDayProgressStrip: React.FC<WeekDayProgressStripProps> = ({
  weekDateKeys,
  selectedDateKey,
  logsByDate,
  palette,
  variant = 'mobile',
  onSelectDate,
}) => {
  const isMobile = variant === 'mobile';

  return (
    <div
      className={
        isMobile
          ? 'grid grid-cols-7 items-center gap-1 w-full max-w-md mx-auto'
          : 'flex items-center gap-1.5 overflow-x-auto pb-0.5'
      }
      role="tablist"
      aria-label="Daily progress calendar"
    >
      {weekDateKeys.map((dk) => {
        const d = parseDateKey(dk);
        const dayShort = d.toLocaleDateString('en-US', { weekday: 'short' });
        const dayNum = d.getDate();
        const isSelected = dk === selectedDateKey;
        const percent = Math.max(0, Math.min(100, Math.round(logsByDate[dk]?.percent ?? 0)));
        const strokeOffset = RING_CIRCUMFERENCE * (1 - percent / 100);
        const ringColor =
          percent >= 70 || isSelected
            ? palette.primary
            : percent > 0
            ? palette.secondary
            : 'transparent';

        return (
          <button
            key={dk}
            type="button"
            role="tab"
            aria-selected={isSelected}
            aria-label={`${dayShort} ${dayNum}, ${percent}% complete`}
            onClick={() => onSelectDate(dk)}
            className={`flex flex-col items-center justify-center gap-1.5 rounded-full transition-all ${
              isMobile ? 'w-full min-w-0 py-2 px-0.5 min-h-[68px]' : 'shrink-0 min-w-[44px] py-2 px-2 min-h-[68px]'
            } ${
              isSelected
                ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800/60'
            }`}
          >
            <span
              className={`text-[9.5px] sm:text-[10px] font-medium leading-none ${
                isSelected
                  ? 'text-white/80 dark:text-slate-600'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {dayShort}
            </span>

            <svg
              width={isMobile ? 22 : 22}
              height={isMobile ? 22 : 22}
              viewBox="0 0 22 22"
              aria-hidden="true"
              className="shrink-0"
            >
              <circle
                cx="11"
                cy="11"
                r={RING_RADIUS}
                fill="none"
                strokeWidth="2.4"
                className={
                  isSelected
                    ? 'stroke-white/20 dark:stroke-slate-900/15'
                    : 'stroke-slate-300/60 dark:stroke-slate-700/70'
                }
              />
              {percent > 0 && (
                <circle
                  cx="11"
                  cy="11"
                  r={RING_RADIUS}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={strokeOffset}
                  transform="rotate(-90 11 11)"
                  className="transition-all duration-300"
                />
              )}
            </svg>

            <span
              className={`text-xs font-extrabold font-mono-num leading-none ${
                isSelected
                  ? 'text-white dark:text-slate-950'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {dayNum}
            </span>
          </button>
        );
      })}
    </div>
  );
};
