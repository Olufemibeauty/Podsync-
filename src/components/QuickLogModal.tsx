import React, { useEffect, useState } from 'react';
import { Check, Minus, Moon, Plus, Sparkles, X } from 'lucide-react';
import {
  BLOCKER_TAGS,
  formatHabitValue,
  formatShortDisplayDate,
  isHabitRestDay,
} from '../lib/gamification';
import { HabitGoal, RingPalette, VALIDATION_LIMITS } from '../types/habit';
import { HabitIconBadge } from './HabitIconBadge';

interface QuickLogModalProps {
  open: boolean;
  onClose: () => void;
  habits: HabitGoal[];
  entries: Record<string, number>;
  subtaskChecks?: string[];
  initialNote?: string;
  initialBlockerTags?: string[];
  todayFocusMinutes?: number;
  todayUrgeCount?: number;
  selectedDateKey: string;
  palette: RingPalette;
  onSetHabitValue: (habitId: string, value: number) => void;
  onNudgeHabit: (habit: HabitGoal, direction: 1 | -1) => void;
  onToggleSubtask: (habit: HabitGoal, subtaskIndex: number) => void;
  onSaveReflection: (dateKey: string, note: string, blockerTags: string[]) => void;
  onCreateGoal?: () => void;
}

export const QuickLogModal: React.FC<QuickLogModalProps> = ({
  open,
  onClose,
  habits,
  entries,
  subtaskChecks = [],
  initialNote = '',
  initialBlockerTags = [],
  todayFocusMinutes = 0,
  todayUrgeCount = 0,
  selectedDateKey,
  palette,
  onSetHabitValue,
  onNudgeHabit,
  onToggleSubtask,
  onSaveReflection,
  onCreateGoal,
}) => {
  const [note, setNote] = useState(initialNote);
  const [selectedTags, setSelectedTags] = useState<string[]>(initialBlockerTags);
  const [shutdownSaved, setShutdownSaved] = useState(false);

  useEffect(() => {
    if (open) {
      setNote(initialNote);
      setSelectedTags(initialBlockerTags);
      setShutdownSaved(false);
    }
  }, [open, selectedDateKey, initialNote, initialBlockerTags]);

  if (!open) return null;

  const checkedSet = new Set(subtaskChecks);
  const completedTodayCount = habits.filter(
    (h) => Number(entries[h.id] || 0) >= h.target
  ).length;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => {
      if (prev.includes(tag)) return prev.filter((t) => t !== tag);
      if (prev.length >= VALIDATION_LIMITS.MAX_BLOCKER_TAGS) return prev;
      return [...prev, tag];
    });
  };

  const handleDone = () => {
    const noteChanged = note.trim() !== (initialNote || '').trim();
    const tagsChanged =
      selectedTags.length !== (initialBlockerTags || []).length ||
      selectedTags.some((t, i) => t !== initialBlockerTags[i]);
    if (noteChanged || tagsChanged) {
      onSaveReflection(selectedDateKey, note, selectedTags);
    }
    onClose();
  };

  const handleEveningShutdown = () => {
    onSaveReflection(selectedDateKey, note, selectedTags);
    setShutdownSaved(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-sm sm:p-4"
      onClick={handleDone}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#171E1B] border border-slate-200/80 dark:border-slate-800 p-6 shadow-2xl max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mx-auto mb-4" />
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white font-display">
              Quick Check-In &amp; Rituals
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {formatShortDisplayDate(selectedDateKey)} · Update goals, subtasks &amp; shutdown wrap-up
            </p>
          </div>
          <button
            type="button"
            onClick={handleDone}
            aria-label="Close quick check-in"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 overflow-y-auto pr-1 flex-1">
          {habits.length === 0 && (
            <div className="rounded-2xl bg-[#F6F7F5] dark:bg-slate-900/70 p-5 text-center space-y-3">
              <p className="text-sm font-bold text-slate-900 dark:text-white font-display">
                No goals created yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Create your first daily goal and tag it with Health, Work, or Mindfulness to start tracking.
              </p>
              {onCreateGoal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onCreateGoal();
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-xs font-bold text-white shadow-xs hover:opacity-95"
                  style={{ backgroundColor: palette.primary }}
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Your First Goal</span>
                </button>
              )}
            </div>
          )}

          {habits.map((h) => {
            const val = Number(entries[h.id] || 0);
            const effectiveTarget = h.target;
            const reached = val >= effectiveTarget;
            const subtasks = h.subtasks || [];
            return (
              <div
                key={h.id}
                className="rounded-2xl bg-[#F6F7F5] dark:bg-slate-900/70 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: palette.softPrimary,
                        color: palette.primary,
                      }}
                    >
                      <HabitIconBadge icon={h.icon} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {h.title}
                        </span>
                        {isHabitRestDay(h, selectedDateKey) && (
                          <span className="inline-flex items-center rounded-md bg-slate-200/80 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                            Rest day
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                        {formatHabitValue(val, h.unit)} /{' '}
                        {formatHabitValue(effectiveTarget, h.unit)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onNudgeHabit(h, -1)}
                      aria-label={`Decrease ${h.title}`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNudgeHabit(h, 1)}
                      aria-label={`Increase ${h.title}`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: palette.primary }}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetHabitValue(h.id, effectiveTarget)}
                      aria-label={`Complete ${h.title}`}
                      className={`flex h-10 px-3 items-center justify-center gap-1 rounded-xl text-xs font-semibold transition-colors ${
                        reached
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>100%</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <input
                    type="range"
                    min={0}
                    max={effectiveTarget}
                    step={h.step / 2 >= 0.25 ? h.step / 2 : h.step}
                    value={Math.min(effectiveTarget, val)}
                    onChange={(e) => onSetHabitValue(h.id, Number(e.target.value))}
                    aria-label={`${h.title} progress slider`}
                    className="flex-1 accent-emerald-500 cursor-pointer"
                  />
                  <input
                    type="number"
                    min={0}
                    max={h.target * 2}
                    step={h.step >= 1 ? 1 : 0.1}
                    value={val}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      if (Number.isFinite(num) && num >= 0) {
                        onSetHabitValue(h.id, num);
                      }
                    }}
                    aria-label={`Exact ${h.title} value in ${h.unit}`}
                    className="w-20 h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 px-2.5 text-right text-xs font-bold text-slate-900 dark:text-white font-num focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {subtasks.length > 0 && (
                  <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 space-y-1.5">
                    {subtasks.map((st, idx) => {
                      const done = checkedSet.has(`${h.id}:${idx}`);
                      return (
                        <button
                          key={`${h.id}-ql-${idx}`}
                          type="button"
                          onClick={() => onToggleSubtask(h, idx)}
                          className="w-full flex items-center gap-2.5 text-left py-1 text-xs"
                        >
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md border ${
                              done
                                ? 'border-transparent text-white'
                                : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                            }`}
                            style={done ? { backgroundColor: palette.primary } : undefined}
                          >
                            {done && <Check className="w-2.5 h-2.5" />}
                          </span>
                          <span
                            className={
                              done
                                ? 'line-through text-slate-400'
                                : 'text-slate-700 dark:text-slate-200 font-medium'
                            }
                          >
                            {st}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {/* Evening Shutdown & Reflection */}
          <div className="rounded-2xl bg-[#F6F7F5] dark:bg-slate-900/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                <Moon className="w-3.5 h-3.5" style={{ color: palette.primary }} />
                <span>Evening Shutdown &amp; Focus Tags</span>
              </span>
              <span className="text-[11px] text-slate-400 font-num">
                {note.length}/{VALIDATION_LIMITS.MAX_NOTE_LENGTH}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {BLOCKER_TAGS.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`h-8 px-3 rounded-xl text-xs font-semibold transition-colors ${
                      active
                        ? 'text-white shadow-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700'
                    }`}
                    style={active ? { backgroundColor: palette.primary } : undefined}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            <textarea
              rows={2}
              maxLength={VALIDATION_LIMITS.MAX_NOTE_LENGTH}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What helped or blocked your focus today?"
              className="w-full rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 p-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
            />

            {shutdownSaved ? (
              <div className="rounded-xl bg-emerald-500/12 border border-emerald-500/25 px-3 py-2.5 flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 font-num">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  Shutdown complete: {completedTodayCount}/{habits.length} goals · {todayFocusMinutes}m focused · {todayUrgeCount} urges resisted.
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleEveningShutdown}
                className="w-full h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                Save Evening Shutdown Wrap-Up
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleDone}
          className="mt-5 w-full h-12 rounded-full text-sm font-semibold text-white shrink-0"
          style={{ backgroundColor: palette.primary }}
        >
          Done
        </button>
      </div>
    </div>
  );
};
