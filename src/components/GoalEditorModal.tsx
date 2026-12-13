import React, { useEffect, useState } from 'react';
import {
  BarChart2,
  Check,
  CheckSquare,
  Clock,
  Link2,
  Pencil,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { addDays, formatDateKey } from '../lib/gamification';
import { SMART_GOAL_TEMPLATES, SmartGoalTemplate } from '../lib/productivityPlus';
import {
  HabitGoal,
  HabitIcon,
  HabitTimeOfDay,
  HabitVizType,
  RingPalette,
  VALIDATION_LIMITS,
} from '../types/habit';
import { HabitIconBadge } from './HabitIconBadge';

interface GoalEditorModalProps {
  open: boolean;
  habit: HabitGoal | null;
  existingHabits?: HabitGoal[];
  prefillTitle?: string;
  prefillCategory?: string;
  palette: RingPalette;
  onClose: () => void;
  onSave: (input: {
    id?: string;
    title: string;
    icon: HabitIcon;
    vizType: HabitVizType;
    unit: string;
    target: number;
    step: number;
    durationDays: number;
    startDateKey: string;
    dailyDeadlineTime: string;
    isImportant: boolean;
    subtasks: string[];
    stackAfterHabitId?: string;
    timeOfDay: HabitTimeOfDay;
    restDays: number[];
    category: string;
  }) => Promise<void> | void;
  onArchive?: (habitId: string) => Promise<void> | void;
}

const ICON_OPTIONS: { id: HabitIcon; label: string }[] = [
  { id: 'target', label: 'Goal' },
  { id: 'zap', label: 'Sprint' },
  { id: 'clock', label: 'Timer' },
  { id: 'sun', label: 'Focus' },
  { id: 'book', label: 'Study' },
  { id: 'star', label: 'Write' },
  { id: 'shield', label: 'Shield' },
  { id: 'dumbbell', label: 'Train' },
];

const VIZ_OPTIONS: { id: HabitVizType; label: string }[] = [
  { id: 'segments', label: 'Segments' },
  { id: 'donut', label: 'Ring' },
  { id: 'dots', label: 'Dots' },
  { id: 'bars', label: 'Bars' },
];

const DURATION_PRESETS = [3, 7, 10, 14, 30];

const TIME_OF_DAY_OPTIONS: { id: HabitTimeOfDay; label: string }[] = [
  { id: 'anytime', label: 'Anytime' },
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
];

const WEEKDAY_OPTIONS: { day: number; label: string; full: string }[] = [
  { day: 0, label: 'S', full: 'Sunday' },
  { day: 1, label: 'M', full: 'Monday' },
  { day: 2, label: 'T', full: 'Tuesday' },
  { day: 3, label: 'W', full: 'Wednesday' },
  { day: 4, label: 'T', full: 'Thursday' },
  { day: 5, label: 'F', full: 'Friday' },
  { day: 6, label: 'S', full: 'Saturday' },
];

export const GoalEditorModal: React.FC<GoalEditorModalProps> = ({
  open,
  habit,
  existingHabits = [],
  prefillTitle = '',
  prefillCategory = '',
  palette,
  onClose,
  onSave,
  onArchive,
}) => {
  const todayKey = formatDateKey(new Date());
  const [title, setTitle] = useState('');
  const [icon, setIcon] = useState<HabitIcon>('target');
  const [trackMode, setTrackMode] = useState<'yesno' | 'count'>('count');
  const [vizType, setVizType] = useState<HabitVizType>('bars');
  const [unit, setUnit] = useState('min');
  const [target, setTarget] = useState('60');
  const [step, setStep] = useState('15');
  const [durationDays, setDurationDays] = useState('10');
  const [dailyDeadlineTime, setDailyDeadlineTime] = useState('20:00');
  const [isImportant, setIsImportant] = useState(true);
  const [subtasks, setSubtasks] = useState<string[]>([]);
  const [stackAfterHabitId, setStackAfterHabitId] = useState<string>('');
  const [timeOfDay, setTimeOfDay] = useState<HabitTimeOfDay>('anytime');
  const [restDays, setRestDays] = useState<number[]>([]);
  const [category, setCategory] = useState<string>('General');
  const [newSubtaskInput, setNewSubtaskInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (habit) {
      setTitle(habit.title);
      setIcon(habit.icon);
      const isYesNo = habit.target === 1 && habit.unit === 'done';
      setTrackMode(isYesNo ? 'yesno' : 'count');
      setVizType(habit.vizType);
      setUnit(habit.unit);
      setTarget(String(habit.target));
      setStep(String(habit.step));
      setDurationDays(String(habit.durationDays || 10));
      setDailyDeadlineTime(habit.dailyDeadlineTime || '20:00');
      setIsImportant(Boolean(habit.isImportant));
      setSubtasks(habit.subtasks || []);
      setStackAfterHabitId(habit.stackAfterHabitId || '');
      setTimeOfDay(habit.timeOfDay || 'anytime');
      setRestDays(Array.isArray(habit.restDays) ? habit.restDays : []);
      setCategory(habit.category || 'General');
    } else {
      setTitle(prefillTitle.slice(0, VALIDATION_LIMITS.MAX_HABIT_TITLE));
      setIcon('target');
      setTrackMode('count');
      setVizType('bars');
      setUnit('min');
      setTarget('60');
      setStep('15');
      setDurationDays('10');
      setDailyDeadlineTime('20:00');
      setIsImportant(true);
      setSubtasks([]);
      setStackAfterHabitId('');
      setTimeOfDay('anytime');
      setRestDays([]);
      setCategory(prefillCategory.trim().slice(0, VALIDATION_LIMITS.MAX_HABIT_CATEGORY) || 'General');
    }
    setNewSubtaskInput('');
    setError(null);
  }, [open, habit, prefillTitle, prefillCategory]);

  if (!open) return null;

  const stackableHabits = existingHabits.filter((h) => h.id !== habit?.id);

  const applyTemplate = (tpl: SmartGoalTemplate) => {
    setTitle(tpl.title);
    setIcon(tpl.icon);
    const isYesNo = tpl.target === 1 && tpl.unit === 'done';
    setTrackMode(isYesNo ? 'yesno' : 'count');
    setVizType(tpl.vizType);
    setUnit(tpl.unit);
    setTarget(String(tpl.target));
    setStep(String(tpl.step));
    setDurationDays(String(tpl.durationDays));
    setDailyDeadlineTime(tpl.dailyDeadlineTime);
    setIsImportant(tpl.isImportant);
    setCategory(tpl.category || 'General');
    setSubtasks(tpl.subtasks);
    setError(null);
  };

  const parsedDuration = Math.max(
    1,
    Math.min(365, Math.round(Number(durationDays) || 10))
  );
  const startKey = habit?.startDateKey || todayKey;
  const computedDeadline = addDays(startKey, parsedDuration);

  const initials = (title.trim() || 'NG')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Name your productivity goal to continue.');
      return;
    }

    if (
      !Number.isFinite(parsedDuration) ||
      parsedDuration < VALIDATION_LIMITS.MIN_DURATION_DAYS ||
      parsedDuration > VALIDATION_LIMITS.MAX_DURATION_DAYS
    ) {
      setError('Goal timer must be between 1 and 365 days.');
      return;
    }

    const cleanSubtasks = subtasks
      .map((s) => s.trim().slice(0, VALIDATION_LIMITS.MAX_SUBTASK_LENGTH))
      .filter(Boolean)
      .slice(0, VALIDATION_LIMITS.MAX_SUBTASKS);

    const validStackId =
      stackAfterHabitId && stackableHabits.some((h) => h.id === stackAfterHabitId)
        ? stackAfterHabitId
        : '';

    if (trackMode === 'yesno') {
      await onSave({
        id: habit?.id,
        title: cleanTitle,
        icon,
        vizType: 'dots',
        unit: 'done',
        target: 1,
        step: 1,
        durationDays: parsedDuration,
        startDateKey: startKey,
        dailyDeadlineTime,
        isImportant,
        subtasks: cleanSubtasks,
        stackAfterHabitId: validStackId,
        timeOfDay,
        restDays,
        category: category.trim() || 'General',
      });
      onClose();
      return;
    }

    const cleanUnit = unit.trim();
    const numTarget = Number(target);
    const numStep = Number(step);

    if (!cleanUnit) {
      setError('Enter a unit (e.g. min, hrs, tasks, pgs).');
      return;
    }
    if (
      !Number.isFinite(numTarget) ||
      numTarget <= 0 ||
      numTarget > VALIDATION_LIMITS.MAX_HABIT_TARGET
    ) {
      setError('Daily target must be a positive number.');
      return;
    }
    if (
      !Number.isFinite(numStep) ||
      numStep <= 0 ||
      numStep > VALIDATION_LIMITS.MAX_HABIT_STEP
    ) {
      setError('Step increment must be a positive number.');
      return;
    }

    await onSave({
      id: habit?.id,
      title: cleanTitle,
      icon,
      vizType,
      unit: cleanUnit,
      target: numTarget,
      step: numStep,
      durationDays: parsedDuration,
      startDateKey: startKey,
      dailyDeadlineTime,
      isImportant,
      subtasks: cleanSubtasks,
      stackAfterHabitId: validStackId,
      timeOfDay,
      restDays,
      category: category.trim() || 'General',
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/40 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[490px] rounded-t-[32px] sm:rounded-[32px] bg-[#E9EEEC] dark:bg-[#141A17] p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-4">
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white px-1 py-1"
          >
            Cancel
          </button>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white font-display">
            {habit ? `Edit ${habit.title}` : 'New productivity goal'}
          </h2>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            className="text-sm font-bold px-2 py-1 rounded-lg transition-colors"
            style={{ color: title.trim() ? palette.primary : '#94A3B8' }}
          >
            {habit ? 'Save' : 'Create'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Smart Goal Templates Bar (new goals only) */}
          {!habit && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 px-1 text-xs font-bold text-slate-500 dark:text-slate-400">
                <Sparkles className="w-3.5 h-3.5" style={{ color: palette.primary }} />
                <span>Smart Goal Templates</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {SMART_GOAL_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className="rounded-2xl bg-[#FAFBF9] dark:bg-[#171E1B] px-3 py-2.5 text-left hover:bg-white dark:hover:bg-slate-800/80 transition-colors shadow-[0_2px_10px_rgba(15,23,42,0.025)]"
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {tpl.label}
                    </div>
                    <div className="text-[10.5px] text-slate-400 truncate mt-0.5">
                      {tpl.subtitle}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Hero Goal Title & Timer Summary */}
          <div className="rounded-[26px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 sm:p-5 shadow-[0_4px_20px_rgba(15,23,42,0.035)] space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="relative shrink-0">
                <span
                  className="flex h-12 w-12 items-center justify-center rounded-full text-sm font-extrabold text-white font-display"
                  style={{ backgroundColor: palette.primary }}
                >
                  {title.trim() ? initials : <HabitIconBadge icon={icon} className="w-5 h-5" />}
                </span>
                <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs">
                  <Pencil className="w-2.5 h-2.5" />
                </span>
              </div>

              <div className="flex-1 min-w-0">
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.MAX_HABIT_TITLE}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Ship MVP, Study 2h, Write thesis"
                  className="w-full bg-transparent text-lg font-extrabold text-slate-900 dark:text-white placeholder:text-slate-400/80 focus:outline-none font-display"
                />
                <div className="text-xs text-slate-400 dark:text-slate-500 font-num">
                  {parsedDuration}-day timer · Final deadline {computedDeadline}
                </div>
              </div>
            </div>

            {/* Important Task Toggle for Distraction Lock */}
            <div className="pt-3 border-t border-slate-200/50 dark:border-slate-800/70 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Shield
                  className="w-4 h-4 shrink-0"
                  style={{ color: isImportant ? palette.primary : '#94A3B8' }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Priority Goal
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    Keep Focus Lock active while this daily target is pending
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isImportant}
                onClick={() => setIsImportant((v) => !v)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                  isImportant ? '' : 'bg-slate-300 dark:bg-slate-700'
                }`}
                style={isImportant ? { backgroundColor: palette.primary } : undefined}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                    isImportant ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Goal Countdown Timer & Daily Deadline */}
          <div className="rounded-[22px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                <Clock className="w-3.5 h-3.5" style={{ color: palette.primary }} />
                <span>Goal Countdown &amp; Daily Deadline</span>
              </span>
              <span className="text-[11px] text-slate-400 font-num">Ends {computedDeadline}</span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {DURATION_PRESETS.map((d) => {
                const selected = parsedDuration === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDurationDays(String(d))}
                    className={`h-8 px-3 rounded-xl text-xs font-bold font-num transition-colors ${
                      selected
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-[#E9EEEC] dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {d} days
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Timer Days (1–365)
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  className="w-full h-10 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3 text-sm font-bold font-num text-slate-900 dark:text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Daily Deadline &amp; Alert
                </label>
                <input
                  type="time"
                  value={dailyDeadlineTime}
                  onChange={(e) => setDailyDeadlineTime(e.target.value)}
                  className="w-full h-10 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3 text-sm font-bold font-num text-slate-900 dark:text-white focus:outline-none"
                />
              </div>
            </div>

            {/* Category Tagging */}
            <div className="pt-1">
              <span className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                Category Tag
              </span>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {['Health', 'Work', 'Mindfulness', 'Fitness', 'Learning', 'General'].map((cat) => {
                  const selected = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`h-7 px-3 rounded-xl text-xs font-bold transition-all ${
                        selected
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                          : 'bg-[#E9EEEC] dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                maxLength={32}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Or type custom category..."
                className="w-full h-10 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none"
              />
            </div>

            {/* Time of Day Category */}
            <div className="pt-1">
              <span className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                Time of Day Group
              </span>
              <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#E9EEEC] dark:bg-slate-900">
                {TIME_OF_DAY_OPTIONS.map((opt) => {
                  const selected = timeOfDay === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTimeOfDay(opt.id)}
                      className={`h-8 rounded-lg text-[11px] font-bold transition-all ${
                        selected
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scheduled Rest / Off Days */}
            <div className="pt-1">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-semibold text-slate-500">
                  Scheduled Rest / Off Days
                </span>
                <span className="text-[10px] text-slate-400 font-num">
                  {restDays.length === 0 ? 'Every day' : `${7 - restDays.length} active days/wk`}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAY_OPTIONS.map((wd) => {
                  const isOff = restDays.includes(wd.day);
                  return (
                    <button
                      key={`rest-${wd.day}`}
                      type="button"
                      aria-label={`${wd.full} ${isOff ? 'rest day' : 'active day'}`}
                      onClick={() =>
                        setRestDays((prev) =>
                          prev.includes(wd.day)
                            ? prev.filter((d) => d !== wd.day)
                            : [...prev, wd.day].sort((a, b) => a - b)
                        )
                      }
                      className={`h-9 rounded-xl text-xs font-bold transition-colors ${
                        isOff
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                          : 'bg-[#E9EEEC] dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {wd.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[10.5px] text-slate-400">
                Tap weekdays to mark as off days — rest days won&apos;t lower daily % or break streaks.
              </p>
            </div>
          </div>

          {/* Habit Stacking ("If -> Then" Chain) */}
          {stackableHabits.length > 0 && (
            <div className="rounded-[22px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <Link2 className="w-3.5 h-3.5" style={{ color: palette.primary }} />
                  <span>Habit Stack (&ldquo;If → Then&rdquo; Chain)</span>
                </span>
                <span className="text-[11px] font-bold font-num" style={{ color: palette.primary }}>
                  +15 XP 2x Combo
                </span>
              </div>
              <select
                value={stackAfterHabitId}
                onChange={(e) => setStackAfterHabitId(e.target.value)}
                aria-label="Stack after goal"
                className="w-full h-10 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none"
              >
                <option value="">Standalone goal (no prerequisite)</option>
                {stackableHabits.map((h) => (
                  <option key={h.id} value={h.id}>
                    After completing: {h.title}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-400">
                Complete the parent goal first, then finish this goal for an automatic +15 XP combo bonus.
              </p>
            </div>
          )}

          {/* Tracking Mode */}
          <div className="space-y-2">
            <span className="block px-1 text-xs font-bold text-slate-500 dark:text-slate-400">
              How will you measure daily progress?
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTrackMode('yesno')}
                className={`rounded-[22px] p-4 text-center transition-all ${
                  trackMode === 'yesno'
                    ? 'bg-[#FAFBF9] dark:bg-[#171E1B] ring-2 ring-slate-900 dark:ring-white shadow-sm'
                    : 'bg-[#FAFBF9]/70 dark:bg-[#171E1B]/60 hover:bg-[#FAFBF9]'
                }`}
              >
                <div className="mx-auto flex h-9 w-9 items-center justify-center">
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded-md"
                    style={{
                      backgroundColor: palette.softPrimary,
                      color: palette.primary,
                    }}
                  >
                    <CheckSquare className="w-4 h-4" />
                  </span>
                </div>
                <div className="mt-2 text-sm font-bold text-slate-900 dark:text-white font-display">
                  Done / Not Done
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400 leading-snug">
                  One tap daily completion
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTrackMode('count')}
                className={`rounded-[22px] p-4 text-center transition-all ${
                  trackMode === 'count'
                    ? 'bg-[#FAFBF9] dark:bg-[#171E1B] ring-2 ring-slate-900 dark:ring-white shadow-sm'
                    : 'bg-[#FAFBF9]/70 dark:bg-[#171E1B]/60 hover:bg-[#FAFBF9]'
                }`}
              >
                <div className="mx-auto flex h-9 w-9 items-center justify-center gap-1.5">
                  <BarChart2 className="w-5 h-5" style={{ color: palette.primary }} />
                  <span className="text-sm font-extrabold text-slate-900 dark:text-white font-num">
                    {target || '60'}
                  </span>
                </div>
                <div className="mt-2 text-sm font-bold text-slate-900 dark:text-white font-display">
                  Measurable Target
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400 leading-snug">
                  Minutes, hours, tasks, pages
                </div>
              </button>
            </div>
          </div>

          {/* Count Details */}
          {trackMode === 'count' && (
            <div className="rounded-[22px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 space-y-4">
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Daily Target
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.1"
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    className="w-full h-10 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3 text-sm font-bold font-num text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Tap Step
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.1"
                    value={step}
                    onChange={(e) => setStep(e.target.value)}
                    className="w-full h-10 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3 text-sm font-bold font-num text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Unit
                  </label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.MAX_HABIT_UNIT}
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="min"
                    className="w-full h-10 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                  Card Style
                </span>
                <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#E9EEEC] dark:bg-slate-900">
                  {VIZ_OPTIONS.map((opt) => {
                    const selected = vizType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setVizType(opt.id)}
                        className={`h-8 rounded-lg text-[11px] font-bold transition-all ${
                          selected
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Daily Subtasks & Milestones (Optional) */}
          <div className="rounded-[22px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Daily Subtasks &amp; Milestones
              </span>
              <span className="text-[11px] text-slate-400 font-num">
                {subtasks.length}/{VALIDATION_LIMITS.MAX_SUBTASKS}
              </span>
            </div>

            {subtasks.length > 0 && (
              <div className="space-y-1.5">
                {subtasks.map((st, idx) => (
                  <div
                    key={`${idx}-${st}`}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
                  >
                    <span className="truncate font-medium">
                      {idx + 1}. {st}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSubtasks((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove subtask ${st}`}
                      className="text-slate-400 hover:text-rose-500 text-xs font-bold px-1"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            {subtasks.length < VALIDATION_LIMITS.MAX_SUBTASKS && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newSubtaskInput}
                  maxLength={VALIDATION_LIMITS.MAX_SUBTASK_LENGTH}
                  onChange={(e) => setNewSubtaskInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const clean = newSubtaskInput.trim();
                      if (clean && subtasks.length < VALIDATION_LIMITS.MAX_SUBTASKS) {
                        setSubtasks((prev) => [...prev, clean]);
                        setNewSubtaskInput('');
                      }
                    }
                  }}
                  placeholder="Add step (e.g. Outline draft)"
                  className="flex-1 h-10 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = newSubtaskInput.trim();
                    if (clean && subtasks.length < VALIDATION_LIMITS.MAX_SUBTASKS) {
                      setSubtasks((prev) => [...prev, clean]);
                      setNewSubtaskInput('');
                    }
                  }}
                  className="h-10 px-3.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold whitespace-nowrap"
                >
                  Add Step
                </button>
              </div>
            )}
          </div>

          {/* Icon Selector */}
          <div className="grid grid-cols-4 gap-2">
            {ICON_OPTIONS.map((opt) => {
              const selected = icon === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setIcon(opt.id)}
                  className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    selected
                      ? 'text-white shadow-xs'
                      : 'bg-[#FAFBF9] dark:bg-[#171E1B] text-slate-600 dark:text-slate-300'
                  }`}
                  style={selected ? { backgroundColor: palette.primary } : undefined}
                >
                  <HabitIconBadge icon={opt.id} className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400 px-1">{error}</p>
          )}

          <div className="flex items-center gap-2.5 pt-1">
            {habit && onArchive && (
              <button
                type="button"
                onClick={async () => {
                  await onArchive(habit.id);
                  onClose();
                }}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FAFBF9] dark:bg-[#171E1B] text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                aria-label={`Remove ${habit.title}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              className="flex-1 h-12 rounded-full text-sm font-bold text-white shadow-sm hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center gap-2 font-display"
              style={{ backgroundColor: palette.primary }}
            >
              <Check className="w-4 h-4" />
              <span>{habit ? 'Save Goal' : 'Start Goal Timer'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
