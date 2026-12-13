import React, { useMemo } from 'react';
import { RingPalette } from '../types/habit';

interface DottedRadialGaugeProps {
  primaryPercent: number;
  secondaryPercent?: number;
  yesterdayPercent: number;
  palette: RingPalette;
  mode: 'together' | 'solo';
  hasPartner?: boolean;
  primaryLabel: string;
  secondaryLabel?: string;
  onPairUpClick?: () => void;
}

function hexToSoftTint(hex: string, alpha = 0.36): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(100, 116, 139, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const DottedRadialGauge: React.FC<DottedRadialGaugeProps> = ({
  primaryPercent,
  secondaryPercent = 0,
  yesterdayPercent,
  palette,
  mode,
  hasPartner = false,
  onPairUpClick,
}) => {
  const clampedPrimary = Math.max(0, Math.min(100, Math.round(primaryPercent)));
  const clampedSecondary = hasPartner
    ? Math.max(0, Math.min(100, Math.round(secondaryPercent)))
    : clampedPrimary;

  const displayPercent =
    mode === 'together' && hasPartner
      ? Math.round((clampedPrimary + clampedSecondary) / 2)
      : clampedPrimary;

  // 2-row horseshoe arch filling symmetrically from top-center (-96° / -84°) down toward bottom ends (-212° / +32°)
  const { leftOuter, leftInner, rightOuter, rightInner } = useMemo(() => {
    const cx = 160;
    const cy = 158;
    const outerR = 112;
    const innerR = 92;

    const makeArcDots = (
      startDeg: number,
      endDeg: number,
      radius: number,
      count: number,
      dotR: number
    ) =>
      Array.from({ length: count }, (_, idx) => {
        const t = idx / (count - 1);
        const angleRad = ((startDeg + t * (endDeg - startDeg)) * Math.PI) / 180;
        return {
          idx,
          x: cx + Math.cos(angleRad) * radius,
          y: cy + Math.sin(angleRad) * radius,
          r: dotR,
        };
      });

    return {
      leftOuter: makeArcDots(-96, -212, outerR, 12, 5.7),
      leftInner: makeArcDots(-97, -208, innerR, 10, 4.9),
      rightOuter: makeArcDots(-84, 32, outerR, 12, 5.7),
      rightInner: makeArcDots(-83, 28, innerR, 10, 4.9),
    };
  }, []);

  const leftEmptyStroke = hexToSoftTint(palette.primary, 0.36);
  const rightEmptyStroke = hexToSoftTint(palette.secondary, 0.36);

  const renderDots = (
    dots: { idx: number; x: number; y: number; r: number }[],
    percent: number,
    activeColor: string,
    emptyStroke: string,
    prefix: string
  ) => {
    const filled = Math.round((percent / 100) * dots.length);
    return dots.map((dot) => {
      const isFilled = dot.idx < filled;
      return (
        <circle
          key={`${prefix}-${dot.idx}`}
          cx={dot.x}
          cy={dot.y}
          r={dot.r}
          fill={isFilled ? activeColor : 'transparent'}
          stroke={isFilled ? activeColor : emptyStroke}
          strokeWidth={isFilled ? 0 : 1.35}
          className="transition-colors duration-300"
        />
      );
    });
  };

  const rightPercent = mode === 'together' && hasPartner ? clampedSecondary : clampedPrimary;

  return (
    <div className="relative flex flex-col items-center justify-center select-none w-full">
      <div className="relative w-full max-w-[292px] sm:max-w-[330px] aspect-[320/246]">
        <svg
          viewBox="0 0 320 246"
          className="w-full h-full overflow-visible"
          role="img"
          aria-label={`Goals reached today: ${displayPercent} percent`}
        >
          <defs>
            <path id="gaugeCrownOuterArc" d="M 26 158 A 134 134 0 0 1 294 158" />
          </defs>
          <text
            fill="currentColor"
            className="text-[10px] font-semibold tracking-[0.22em] uppercase text-slate-500 dark:text-slate-400 font-display"
          >
            <textPath href="#gaugeCrownOuterArc" startOffset="50%" textAnchor="middle">
              Goals Reached Today
            </textPath>
          </text>

          {/* Left Half (Primary Color) */}
          {renderDots(leftOuter, clampedPrimary, palette.primary, leftEmptyStroke, 'lo')}
          {renderDots(leftInner, clampedPrimary, palette.primary, leftEmptyStroke, 'li')}

          {/* Right Half (Secondary Color — dual-color arch in both Together & Solo modes) */}
          {renderDots(rightOuter, rightPercent, palette.secondary, rightEmptyStroke, 'ro')}
          {renderDots(rightInner, rightPercent, palette.secondary, rightEmptyStroke, 'ri')}
        </svg>

        {/* Center Numerals */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-9">
          <div className="text-[68px] sm:text-[74px] leading-none font-extrabold tracking-tight text-[#1E2A32] dark:text-white font-num">
            {displayPercent}
          </div>
          <span className="mt-1 text-[11px] font-semibold tracking-[0.26em] uppercase text-slate-500 dark:text-slate-400 font-display">
            Percent
          </span>

          <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 font-num">
            <span>Yesterday</span>
            <span className="font-bold text-slate-700 dark:text-slate-200">{yesterdayPercent}%</span>
          </div>

          {mode === 'together' && !hasPartner && onPairUpClick && (
            <button
              type="button"
              onClick={onPairUpClick}
              className="mt-2.5 inline-flex h-9 items-center justify-center rounded-full px-5 text-xs font-bold text-white shadow-sm hover:opacity-95 active:scale-95 transition-all"
              style={{ backgroundColor: palette.primary }}
            >
              Pair up to start
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
