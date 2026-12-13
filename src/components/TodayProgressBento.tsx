import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import {
  formatHabitValue,
  formatShortDisplayDate,
  isHabitRestDay,
} from '../lib/gamification';
import { HabitGoal, RingPalette } from '../types/habit';
import { HabitIconBadge } from './HabitIconBadge';

interface TodayProgressBentoProps {
  habits: HabitGoal[];
  entries: Record<string, number>;
  getPartnerHabitValue: (habit: HabitGoal) => number;
  mode: 'together' | 'solo';
  hasPartner: boolean;
  partnerName?: string;
  myName: string;
  selectedDateKey: string;
  todayKey: string;
  palette: RingPalette;
  onQuickAdjust: (habit: HabitGoal) => void;
  onNudge: (habit: HabitGoal, direction: 1 | -1) => void;
  onPairUp?: () => void;
}

function softTint(hex: string, alpha = 0.16): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(148, 163, 184, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function formatCompactMetric(value: number, unit: string, showDashOnZero = false): string {
  if (!Number.isFinite(value) || value <= 0) {
    return showDashOnZero ? '—' : unit === 'steps' ? '0' : `0 ${unit}`;
  }
  return formatHabitValue(value, unit);
}

export const TodayProgressBento: React.FC<TodayProgressBentoProps> = ({
  habits,
  entries,
  getPartnerHabitValue,
  mode,
  hasPartner,
  partnerName,
  myName,
  selectedDateKey,
  todayKey,
  palette,
  onQuickAdjust,
  onNudge,
  onPairUp,
}) => {
  const [page, setPage] = useState(0);

  // Order habits so page 0 prioritizes explicit vizTypes (segments -> donut/bars -> dots), then appends remaining habits
  const orderedHabits = useMemo(() => {
    if (habits.length <= 3) return habits;
    const used = new Set<string>();
    const first = habits.find((h) => h.vizType === 'segments') || habits[0];
    if (first) used.add(first.id);
    const second =
      habits.find((h) => !used.has(h.id) && (h.vizType === 'donut' || h.vizType === 'bars')) ||
      habits.find((h) => !used.has(h.id));
    if (second) used.add(second.id);
    const third =
      habits.find((h) => !used.has(h.id) && h.vizType === 'dots') ||
      habits.find((h) => !used.has(h.id));
    if (third) used.add(third.id);

    const head = [first, second, third].filter((h): h is HabitGoal => Boolean(h));
    const tail = habits.filter((h) => !used.has(h.id));
    return [...head, ...tail];
  }, [habits]);

  const pageSize = 3;
  const totalPages = Math.max(1, Math.ceil(orderedHabits.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);

  useEffect(() => {
    if (page >= totalPages) {
      setPage(Math.max(0, totalPages - 1));
    }
  }, [page, totalPages]);

  if (habits.length === 0) return null;

  const visibleSlice = orderedHabits.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const heroHabit = visibleSlice[0] || null;
  const ringHabit = visibleSlice[1] || null;
  const dotsHabit = visibleSlice[2] || null;

  const isTogetherPaired = mode === 'together' && hasPartner;
  const dateSubtitle =
    selectedDateKey === todayKey ? 'Today' : formatShortDisplayDate(selectedDateKey);

  const renderQuickAddBtn = (habit: HabitGoal, tintBg: string) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onNudge(habit, 1);
      }}
      aria-label={`Log +${habit.step} ${habit.unit} for ${habit.title}`}
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EEF2EF] dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 transition-all"
      style={{ boxShadow: `inset 0 0 0 1px ${tintBg}` }}
    >
      <Plus className="w-3.5 h-3.5" />
    </button>
  );

  const renderHeroSegmentedCard = (habit: HabitGoal) => {
    const myVal = Math.max(0, Number(entries[habit.id] || 0));
    const myRatio = Math.min(1, myVal / Math.max(0.001, habit.target));
    const partnerVal = isTogetherPaired ? Math.max(0, getPartnerHabitValue(habit)) : 0;
    const rightRatio = isTogetherPaired
      ? Math.min(1, partnerVal / Math.max(0.001, habit.target))
      : mode === 'solo'
      ? 1
      : 0;
    const isResting = isHabitRestDay(habit, selectedDateKey);

    const totalSegs = 8;
    const myFilledSegs = myVal > 0 ? Math.max(1, Math.round(myRatio * totalSegs)) : 0;
    const rightFilledSegs =
      rightRatio > 0 ? Math.max(1, Math.round(rightRatio * totalSegs)) : 0;

    const myTrack = softTint(palette.primary, 0.16);
    const rightTrack = softTint(palette.secondary, 0.16);

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onQuickAdjust(habit)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onQuickAdjust(habit);
          }
        }}
        className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] border border-white/85 dark:border-slate-800/80 p-4 sm:p-5 shadow-[0_2px_14px_rgba(15,23,42,0.03)] cursor-pointer hover:shadow-[0_6px_22px_rgba(15,23,42,0.06)] transition-all overflow-hidden min-w-0"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: palette.softPrimary, color: palette.primary }}
            >
              <HabitIconBadge icon={habit.icon} className="w-3.5 h-3.5" />
            </span>
            <span className="text-xs sm:text-[13px] font-bold text-slate-800 dark:text-slate-100 truncate font-display">
              {habit.title}
            </span>
            {isResting && (
              <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                Rest
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 font-num">
              {dateSubtitle}
            </span>
            {renderQuickAddBtn(habit, palette.softPrimary)}
          </div>
        </div>

        {/* Slanted Dual Segmented Bars + Center Icon Badge */}
        <div className="mt-3.5 flex items-center gap-2 sm:gap-3.5">
          {/* Left Bar: User */}
          <div className="flex-1 min-w-0 flex flex-col items-center gap-2">
            <div className="w-full grid grid-cols-8 gap-0.5 sm:gap-1.5 px-0.5">
              {Array.from({ length: totalSegs }).map((_, idx) => {
                const filled = idx < myFilledSegs;
                return (
                  <span
                    key={`l-${idx}`}
                    className="h-6 sm:h-7 rounded-[3px] -skew-x-12 transition-colors duration-300"
                    style={{ backgroundColor: filled ? palette.primary : myTrack }}
                  />
                );
              })}
            </div>
            <div className="text-center leading-tight">
              <div className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white font-num">
                {formatCompactMetric(myVal, habit.unit)}
              </div>
              <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500 truncate max-w-[110px]">
                {myName}
              </div>
            </div>
          </div>

          {/* Center Circular Icon */}
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEF2EF] dark:bg-slate-800 text-slate-500 dark:text-slate-300 -mt-5">
            <HabitIconBadge icon={habit.icon} className="w-3.5 h-3.5" />
          </span>

          {/* Right Bar: Partner (or Goal Target in Solo / Invite if unpaired) */}
          <div className="flex-1 min-w-0 flex flex-col items-center gap-2">
            <div className="w-full grid grid-cols-8 gap-0.5 sm:gap-1.5 px-0.5">
              {Array.from({ length: totalSegs }).map((_, idx) => {
                const filled = idx >= totalSegs - rightFilledSegs;
                return (
                  <span
                    key={`r-${idx}`}
                    className="h-6 sm:h-7 rounded-[3px] -skew-x-12 transition-colors duration-300"
                    style={{
                      backgroundColor: filled
                        ? mode === 'solo'
                          ? softTint(palette.secondary, 0.35)
                          : palette.secondary
                        : rightTrack,
                    }}
                  />
                );
              })}
            </div>
            <div className="text-center leading-tight">
              {isTogetherPaired ? (
                <>
                  <div className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white font-num">
                    {formatCompactMetric(partnerVal, habit.unit, true)}
                  </div>
                  <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500 truncate max-w-[110px]">
                    {partnerName || 'Partner'}
                  </div>
                </>
              ) : mode === 'together' && onPairUp ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPairUp();
                  }}
                  className="text-center focus:outline-none"
                >
                  <div
                    className="text-sm sm:text-base font-extrabold font-num"
                    style={{ color: palette.secondary }}
                  >
                    + Invite
                  </div>
                  <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                    Partner
                  </div>
                </button>
              ) : (
                <>
                  <div className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white font-num">
                    {formatHabitValue(habit.target, habit.unit)}
                  </div>
                  <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                    Daily Goal
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderDonutCard = (habit: HabitGoal) => {
    const myVal = Math.max(0, Number(entries[habit.id] || 0));
    const myRatio = Math.min(1, myVal / Math.max(0.001, habit.target));
    const partnerVal = isTogetherPaired ? Math.max(0, getPartnerHabitValue(habit)) : 0;
    const rightRatio = isTogetherPaired
      ? Math.min(1, partnerVal / Math.max(0.001, habit.target))
      : mode === 'solo'
      ? 1
      : 0;
    const isResting = isHabitRestDay(habit, selectedDateKey);

    const outerR = 33;
    const innerR = 23;
    const outerCirc = 2 * Math.PI * outerR;
    const innerCirc = 2 * Math.PI * innerR;
    const outerOffset = outerCirc * (1 - myRatio);
    const innerOffset = innerCirc * (1 - rightRatio);

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onQuickAdjust(habit)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onQuickAdjust(habit);
          }
        }}
        className="min-w-0 overflow-hidden rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] border border-white/85 dark:border-slate-800/80 p-3.5 sm:p-4 shadow-[0_2px_14px_rgba(15,23,42,0.03)] cursor-pointer hover:shadow-[0_6px_22px_rgba(15,23,42,0.06)] transition-all flex flex-col justify-between"
      >
        <div className="flex items-center justify-between gap-1.5 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: palette.softPrimary, color: palette.primary }}
            >
              <HabitIconBadge icon={habit.icon} className="w-3.5 h-3.5" />
            </span>
            <span className="text-xs sm:text-[13px] font-bold text-slate-800 dark:text-slate-100 truncate font-display">
              {habit.title}
            </span>
            {isResting && (
              <span className="text-[9px] font-semibold text-slate-400 shrink-0">Rest</span>
            )}
          </div>
          {renderQuickAddBtn(habit, palette.softPrimary)}
        </div>

        <div className="my-2.5 flex items-center justify-center">
          <svg
            viewBox="0 0 84 84"
            className="w-[74px] h-[74px] sm:w-[86px] sm:h-[86px]"
            aria-hidden="true"
          >
            {/* Outer Track & Arc (User) */}
            <circle
              cx="42"
              cy="42"
              r={outerR}
              fill="none"
              stroke={softTint(palette.primary, 0.16)}
              strokeWidth="7"
            />
            {myRatio > 0 && (
              <circle
                cx="42"
                cy="42"
                r={outerR}
                fill="none"
                stroke={palette.primary}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={outerCirc}
                strokeDashoffset={outerOffset}
                transform="rotate(-90 42 42)"
                className="transition-all duration-500"
              />
            )}

            {/* Inner Track & Arc (Partner or Goal) */}
            <circle
              cx="42"
              cy="42"
              r={innerR}
              fill="none"
              stroke={softTint(palette.secondary, 0.16)}
              strokeWidth="7"
            />
            {rightRatio > 0 && (
              <circle
                cx="42"
                cy="42"
                r={innerR}
                fill="none"
                stroke={
                  mode === 'solo' ? softTint(palette.secondary, 0.45) : palette.secondary
                }
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={innerCirc}
                strokeDashoffset={innerOffset}
                transform="rotate(-90 42 42)"
                className="transition-all duration-500"
              />
            )}
          </svg>
        </div>

        <div className="flex items-baseline justify-center gap-2.5 sm:gap-4 min-w-0 font-num">
          <span
            className="text-xs sm:text-sm font-extrabold truncate"
            style={{ color: palette.primary }}
          >
            {formatCompactMetric(myVal, habit.unit)}
          </span>
          <span
            className="text-xs sm:text-sm font-extrabold truncate"
            style={{ color: palette.secondary }}
          >
            {isTogetherPaired
              ? formatCompactMetric(partnerVal, habit.unit, true)
              : mode === 'solo'
              ? formatHabitValue(habit.target, habit.unit)
              : '—'}
          </span>
        </div>
      </div>
    );
  };

  const renderDotsCard = (habit: HabitGoal) => {
    const myVal = Math.max(0, Number(entries[habit.id] || 0));
    const myRatio = Math.min(1, myVal / Math.max(0.001, habit.target));
    const partnerVal = isTogetherPaired ? Math.max(0, getPartnerHabitValue(habit)) : 0;
    const rightRatio = isTogetherPaired
      ? Math.min(1, partnerVal / Math.max(0.001, habit.target))
      : mode === 'solo'
      ? 1
      : 0;
    const isResting = isHabitRestDay(habit, selectedDateKey);

    const myDotSize = Math.round(12 + myRatio * 22);
    const rightDotSize = Math.round(12 + rightRatio * 22);

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onQuickAdjust(habit)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onQuickAdjust(habit);
          }
        }}
        className="min-w-0 overflow-hidden rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] border border-white/85 dark:border-slate-800/80 p-3.5 sm:p-4 shadow-[0_2px_14px_rgba(15,23,42,0.03)] cursor-pointer hover:shadow-[0_6px_22px_rgba(15,23,42,0.06)] transition-all flex flex-col justify-between"
      >
        <div className="flex items-center justify-between gap-1.5 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: palette.softSecondary, color: palette.secondary }}
            >
              <HabitIconBadge icon={habit.icon} className="w-3.5 h-3.5" />
            </span>
            <span className="text-xs sm:text-[13px] font-bold text-slate-800 dark:text-slate-100 truncate font-display">
              {habit.title}
            </span>
            {isResting && (
              <span className="text-[9px] font-semibold text-slate-400 shrink-0">Rest</span>
            )}
          </div>
          {renderQuickAddBtn(habit, palette.softSecondary)}
        </div>

        <div className="my-2.5 h-[74px] sm:h-[86px] flex items-center justify-center gap-5 sm:gap-7">
          <span
            className="rounded-full transition-all duration-500 shrink-0"
            style={{
              width: `${myDotSize}px`,
              height: `${myDotSize}px`,
              backgroundColor: palette.primary,
              opacity: myVal > 0 ? 1 : 0.72,
            }}
          />
          <span
            className="rounded-full transition-all duration-500 shrink-0"
            style={{
              width: `${rightDotSize}px`,
              height: `${rightDotSize}px`,
              backgroundColor:
                mode === 'solo' ? softTint(palette.secondary, 0.45) : palette.secondary,
              opacity: isTogetherPaired ? (partnerVal > 0 ? 1 : 0.45) : mode === 'solo' ? 0.8 : 0.3,
            }}
          />
        </div>

        <div className="flex items-baseline justify-center gap-2.5 sm:gap-4 min-w-0 font-num">
          <span
            className="text-xs sm:text-sm font-extrabold truncate"
            style={{ color: palette.primary }}
          >
            {formatCompactMetric(myVal, habit.unit, true)}
          </span>
          <span
            className="text-xs sm:text-sm font-extrabold truncate"
            style={{ color: palette.secondary }}
          >
            {isTogetherPaired
              ? formatCompactMetric(partnerVal, habit.unit, true)
              : mode === 'solo'
              ? formatHabitValue(habit.target, habit.unit)
              : '—'}
          </span>
        </div>
      </div>
    );
  };

  const secondaryCards = [
    ringHabit ? { kind: 'donut' as const, habit: ringHabit } : null,
    dotsHabit ? { kind: 'dots' as const, habit: dotsHabit } : null,
  ].filter((c): c is { kind: 'donut' | 'dots'; habit: HabitGoal } => Boolean(c));

  const startIdx = safePage * pageSize + 1;
  const endIdx = Math.min(orderedHabits.length, safePage * pageSize + visibleSlice.length);

  return (
    <div className="space-y-3" aria-label="Today's visual progress comparison">
      {heroHabit && renderHeroSegmentedCard(heroHabit)}

      {secondaryCards.length > 0 && (
        <div
          className={`grid gap-3 ${
            secondaryCards.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
          }`}
        >
          {secondaryCards.map((card) =>
            card.kind === 'donut' ? (
              <React.Fragment key={card.habit.id}>{renderDonutCard(card.habit)}</React.Fragment>
            ) : (
              <React.Fragment key={card.habit.id}>{renderDotsCard(card.habit)}</React.Fragment>
            )
          )}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 font-num">
            Showing {startIdx}–{endIdx} of {orderedHabits.length} goals
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => (p - 1 + totalPages) % totalPages)}
              aria-label="Previous goals page"
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FAFBF9] dark:bg-[#171E1B] border border-slate-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <div className="flex items-center gap-1 px-1">
              {Array.from({ length: totalPages }).map((_, idx) => (
                <button
                  key={`bento-pg-${idx}`}
                  type="button"
                  onClick={() => setPage(idx)}
                  aria-label={`View goals page ${idx + 1}`}
                  className="h-1.5 rounded-full transition-all"
                  style={{
                    width: idx === safePage ? '14px' : '6px',
                    backgroundColor:
                      idx === safePage ? palette.primary : 'rgba(148, 163, 184, 0.35)',
                  }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPage((p) => (p + 1) % totalPages)}
              aria-label="Next goals page"
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FAFBF9] dark:bg-[#171E1B] border border-slate-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
