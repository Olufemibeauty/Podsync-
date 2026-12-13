import React from 'react';
import {
  Check,
  Clock,
  Link2,
  Play,
  Plus,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import {
  formatHabitValue,
  getGoalTimerStatus,
  isHabitRestDay,
} from '../lib/gamification';
import { getGoalBossCheckpoints } from '../lib/productivityPlus';
import { HabitGoal, RingPalette } from '../types/habit';
import { HabitIconBadge } from './HabitIconBadge';

interface HabitCardProps {
  habit: HabitGoal;
  myValue: number;
  partnerValue?: number;
  mode: 'together' | 'solo';
  hasPartner?: boolean;
  palette: RingPalette;
  myLabel: string;
  partnerLabel?: string;
  fullWidth?: boolean;
  nowMs: number;
  todayKey: string;
  subtaskChecks?: string[];
  stackedAfterTitle?: string;
  onNudge: (habit: HabitGoal, direction: 1 | -1) => void;
  onEdit: (habit: HabitGoal) => void;
  onQuickAdjust: (habit: HabitGoal) => void;
  onStartFocus?: (habit: HabitGoal) => void;
  onToggleSubtask?: (habit: HabitGoal, subtaskIndex: number) => void;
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

function formatPrimaryFigure(value: number, unit: string): string {
  if (!Number.isFinite(value) || value <= 0) {
    return unit === 'steps' ? '0' : `0 ${unit}`;
  }
  return formatHabitValue(value, unit);
}

export const HabitCard: React.FC<HabitCardProps> = ({
  habit,
  myValue,
  partnerValue = 0,
  mode,
  hasPartner = false,
  palette,
  myLabel,
  partnerLabel,
  nowMs,
  todayKey,
  subtaskChecks = [],
  stackedAfterTitle,
  onNudge,
  onEdit,
  onQuickAdjust,
  onStartFocus,
  onToggleSubtask,
  onPairUp,
}) => {
  const effectiveTarget = habit.target;
  const isCompletedToday = myValue >= effectiveTarget;
  const isRestDay = isHabitRestDay(habit, todayKey);
  const timer = getGoalTimerStatus(habit, nowMs, todayKey, isCompletedToday);
  const myRatio = Math.min(1, Math.max(0, myValue / Math.max(0.001, effectiveTarget)));
  const primaryTrack = softTint(palette.primary, 0.18);

  const subtasks = habit.subtasks || [];
  const checkedSet = new Set(subtaskChecks);
  const completedSubtasks = subtasks.filter((_, idx) => checkedSet.has(`${habit.id}:${idx}`)).length;
  const checkpoints = getGoalBossCheckpoints(timer.dayNumber, timer.totalDays);

  return (
    <div
      onClick={() => onQuickAdjust(habit)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onQuickAdjust(habit);
        }
      }}
      className="rounded-[24px] bg-[#F7F9F8] dark:bg-[#171E1B] border border-white/80 dark:border-slate-800/80 p-4 sm:p-5 shadow-[0_2px_16px_rgba(15,23,42,0.035)] flex flex-col justify-between cursor-pointer hover:shadow-[0_6px_22px_rgba(15,23,42,0.06)] transition-all overflow-hidden min-w-0"
    >
      {/* Top Row: Uppercase Goal Title + Subtle Interactive Controls */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: palette.softPrimary, color: palette.primary }}
            >
              <HabitIconBadge icon={habit.icon} className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                <span className="text-[13px] font-bold tracking-[0.06em] uppercase text-slate-800 dark:text-slate-100 truncate font-display">
                  {habit.title}
                </span>
                {habit.category && habit.category !== 'General' && (
                  <span
                    className="inline-flex items-center text-[10px] font-bold tracking-wide uppercase shrink-0"
                    style={{ color: palette.primary }}
                  >
                    {habit.category}
                  </span>
                )}
                {isRestDay && (
                  <span className="inline-flex items-center text-[10px] font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                    Rest day
                  </span>
                )}
                {habit.isImportant && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                    <Shield className="w-2.5 h-2.5" />
                    <span>Priority</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {onStartFocus && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onStartFocus(habit);
                }}
                aria-label={`Start focus timer for ${habit.title}`}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E4ECE8] dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                <Play className="w-3 h-3 fill-current" />
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(habit);
              }}
              aria-label={`Customize ${habit.title}`}
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNudge(habit, 1);
              }}
              aria-label={`Log +${habit.step} ${habit.unit} for ${habit.title}`}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E4ECE8] dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {stackedAfterTitle && (
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 pl-0.5 truncate">
            <Link2 className="w-3 h-3 shrink-0" style={{ color: palette.primary }} />
            <span className="truncate">
              After {stackedAfterTitle} · +15 XP 2x combo
            </span>
          </div>
        )}
      </div>

      {/* Solo Mode Progress Bar */}
      {mode === 'solo' && (
        <div className="mt-3.5">
          <div className="flex items-baseline justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: palette.primary }}
                />
                <span className="truncate">
                  {myLabel} · Goal {formatHabitValue(effectiveTarget, habit.unit)}
                </span>
              </div>
              <div className="mt-1 text-[27px] leading-tight font-bold tracking-tight text-[#1A252B] dark:text-white font-num">
                {formatPrimaryFigure(myValue, habit.unit)}
              </div>
            </div>
            <span
              className="text-sm font-extrabold font-num"
              style={{ color: palette.primary }}
            >
              {Math.round(myRatio * 100)}%
            </span>
          </div>
          <div
            className="mt-2.5 h-2.5 w-full rounded-full overflow-hidden"
            style={{ backgroundColor: primaryTrack }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.round(myRatio * 100)}%`,
                backgroundColor: palette.primary,
              }}
            />
          </div>
        </div>
      )}

      {/* Optional Milestones Subtasks */}
      {subtasks.length > 0 && (
        <div className="mt-3.5 pt-2.5 border-t border-slate-200/60 dark:border-slate-800/80 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 font-num">
            <span>Milestones</span>
            <span>
              {completedSubtasks}/{subtasks.length}
            </span>
          </div>
          <div className="space-y-1">
            {subtasks.slice(0, 4).map((st, idx) => {
              const done = checkedSet.has(`${habit.id}:${idx}`);
              return (
                <button
                  key={`${habit.id}-st-${idx}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleSubtask?.(habit, idx);
                  }}
                  className="w-full flex items-center gap-2 text-left py-0.5 text-xs group"
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition-colors ${
                      done
                        ? 'border-transparent text-white'
                        : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                    }`}
                    style={done ? { backgroundColor: palette.primary } : undefined}
                  >
                    {done && <Check className="w-2.5 h-2.5" />}
                  </span>
                  <span
                    className={`truncate ${
                      done
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {st}
                  </span>
                </button>
              );
            })}
            {subtasks.length > 4 && (
              <div className="text-[10px] text-slate-400 font-num">
                +{subtasks.length - 4} more in Quick Check-In
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3-Stage Boss Checkpoints & Countdown Footer */}
      <div className="mt-3 pt-2.5 border-t border-slate-200/60 dark:border-slate-800/80 space-y-2">
        <div className="grid grid-cols-3 gap-1.5">
          {checkpoints.map((cp) => (
            <div key={cp.label} className="space-y-1">
              <div
                className="h-1 w-full rounded-full"
                style={{
                  backgroundColor: cp.reached ? palette.primary : 'rgba(148, 163, 184, 0.22)',
                }}
              />
              <div
                className={`text-[9.5px] font-semibold font-num truncate ${
                  cp.reached ? 'text-slate-700 dark:text-slate-200' : 'text-slate-400'
                }`}
              >
                {cp.label}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] font-num">
          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 truncate">
            <Clock className="w-3 h-3 shrink-0" />
            <span className="truncate">
              Day {timer.dayNumber}/{timer.totalDays} · {timer.goalRemainingText}
            </span>
          </span>
          <span
            className={`shrink-0 font-semibold ${
              timer.urgency === 'completed'
                ? 'text-emerald-600 dark:text-emerald-400'
                : isRestDay
                ? 'text-slate-400 dark:text-slate-500'
                : timer.urgency === 'overdue'
                ? 'text-rose-600 dark:text-rose-400'
                : timer.urgency === 'soon'
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {isRestDay && !isCompletedToday ? 'Scheduled off day' : timer.todayDeadlineText}
          </span>
        </div>
      </div>
    </div>
  );
};
