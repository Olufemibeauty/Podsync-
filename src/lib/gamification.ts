import {
  BadgeDefinition,
  DailyLog,
  HabitGoal,
  PodInfo,
  RingPalette,
  RingPaletteId,
} from '../types/habit';

export const RING_PALETTES: Record<RingPaletteId, RingPalette> = {
  'emerald-cyan': {
    id: 'emerald-cyan',
    label: 'Emerald & Cyan',
    primary: '#19C463',
    secondary: '#10B2C5',
    softPrimary: 'rgba(25, 196, 99, 0.13)',
    softSecondary: 'rgba(16, 178, 197, 0.14)',
  },
  'emerald-berry': {
    id: 'emerald-berry',
    label: 'Emerald & Berry',
    primary: '#19C45E',
    secondary: '#C83B8E',
    softPrimary: 'rgba(25, 196, 94, 0.13)',
    softSecondary: 'rgba(200, 59, 142, 0.14)',
  },
  'cobalt-amber': {
    id: 'cobalt-amber',
    label: 'Cobalt & Amber',
    primary: '#2563EB',
    secondary: '#F59E0B',
    softPrimary: 'rgba(37, 99, 235, 0.12)',
    softSecondary: 'rgba(245, 158, 11, 0.14)',
  },
  'violet-coral': {
    id: 'violet-coral',
    label: 'Violet & Coral',
    primary: '#7C3AED',
    secondary: '#F43F5E',
    softPrimary: 'rgba(124, 58, 237, 0.12)',
    softSecondary: 'rgba(244, 63, 94, 0.14)',
  },
};

export const BLOCKER_TAGS = [
  'Deep Focus',
  'Smooth Flow',
  'Meetings',
  'Fatigue',
  'Social Media',
  'Low Energy',
  'Unclear Scope',
] as const;

export const BADGE_CATALOG: BadgeDefinition[] = [
  {
    id: 'first-step',
    title: 'First Check-In',
    description: 'Log progress on your very first daily goal.',
    xpBonus: 50,
    icon: 'zap',
  },
  {
    id: 'streak-3',
    title: '3-Day Spark',
    description: 'Keep your daily streak alive for 3 consecutive days.',
    xpBonus: 100,
    icon: 'flame',
  },
  {
    id: 'streak-7',
    title: 'Weekly Rhythm',
    description: 'Hit a full 7-day consistency streak.',
    xpBonus: 200,
    icon: 'sun',
  },
  {
    id: 'streak-12',
    title: '12-Day Flame',
    description: 'Reach a 12-day streak milestone with your pod.',
    xpBonus: 350,
    icon: 'award',
  },
  {
    id: 'perfect-day',
    title: '100% Synced',
    description: 'Complete every single active daily goal in one day.',
    xpBonus: 150,
    icon: 'star',
  },
  {
    id: 'focus-master',
    title: 'Focus Finisher',
    description: 'Complete a priority goal and unlock your distraction shield.',
    xpBonus: 120,
    icon: 'target',
  },
  {
    id: 'goal-architect',
    title: 'Goal Architect',
    description: 'Create a custom goal with a countdown deadline.',
    xpBonus: 80,
    icon: 'zap',
  },
  {
    id: 'pod-sync',
    title: 'Pod Partner',
    description: 'Track productivity sprints together inside an accountability pod.',
    xpBonus: 150,
    icon: 'users',
  },
];

export const LEVEL_TITLES = [
  'Initiator',
  'Focused',
  'Builder',
  'Sprinter',
  'Momentum Keeper',
  'Deadline Master',
  'Deep Worker',
  'Productivity Pro',
];

export function computeLevelFromXp(xp: number): {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPercent: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const xpPerLevel = 250;
  const level = Math.floor(safeXp / xpPerLevel) + 1;
  const currentLevelXp = safeXp % xpPerLevel;
  const title = LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];
  return {
    level,
    title,
    currentLevelXp,
    nextLevelXp: xpPerLevel,
    progressPercent: Math.round((currentLevelXp / xpPerLevel) * 100),
  };
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return formatDateKey(d);
}

export function diffDays(startDateKey: string, endDateKey: string): number {
  const start = parseDateKey(startDateKey);
  const end = parseDateKey(endDateKey);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((end.getTime() - start.getTime()) / msPerDay);
}

export function getRecentDateKeys(count: number, endDateKey: string): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    keys.push(addDays(endDateKey, -i));
  }
  return keys;
}

export function formatShortDisplayDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatWeekRangeLabel(endDateKey: string): string {
  const start = parseDateKey(addDays(endDateKey, -6));
  const end = parseDateKey(endDateKey);
  const startMonth = start.toLocaleDateString('en-US', { month: 'short' });
  const endMonth = end.toLocaleDateString('en-US', { month: 'short' });
  if (startMonth === endMonth) {
    return `${startMonth} ${start.getDate()} - ${end.getDate()}`;
  }
  return `${startMonth} ${start.getDate()} - ${endMonth} ${end.getDate()}`;
}

export function formatHabitValue(value: number, unit: string): string {
  if (!Number.isFinite(value) || value <= 0) {
    return `0 ${unit}`;
  }
  if (unit === 'h') {
    const whole = Math.floor(value);
    const mins = Math.round((value - whole) * 60);
    if (mins === 0) return `${whole}h`;
    if (mins === 60) return `${whole + 1}h`;
    return `${whole}h ${mins}m`;
  }
  if (unit === 'steps') {
    return Math.round(value).toLocaleString('en-US');
  }
  if (unit === 'L') {
    return `${value.toFixed(1)} L`;
  }
  const rounded = Number.isInteger(value) ? value.toString() : value.toFixed(1);
  return `${rounded} ${unit}`;
}

export const LEGACY_DEMO_HABIT_IDS = new Set([
  'habit-sleep',
  'habit-steps',
  'habit-meditation',
  'habit-water',
  'habit-deepwork',
  'habit-sideproject',
  'habit-reading',
  'habit-practice',
  'habit-writing',
  'habit-fitness',
  'habit-planning',
]);

export function createStarterHabits(_ownerId: string): HabitGoal[] {
  return [];
}

export interface GoalTimerStatus {
  dayNumber: number;
  totalDays: number;
  daysLeft: number;
  sprintPercent: number;
  goalRemainingText: string;
  todayDeadlineText: string;
  isDailyOverdue: boolean;
  isGoalExpired: boolean;
  urgency: 'completed' | 'on-track' | 'soon' | 'overdue';
}

function buildDateTimeMs(dateKey: string, hhmm: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = hhmm.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 20, mm || 0, 0, 0).getTime();
}

export function formatCountdownSpan(ms: number): string {
  if (ms <= 0) return '0m';
  const totalMinutes = Math.floor(ms / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
}

export function getGoalTimerStatus(
  habit: HabitGoal,
  nowMs: number,
  todayKey: string,
  isCompletedToday: boolean
): GoalTimerStatus {
  const totalDays = Math.max(1, Number(habit.durationDays) || 10);
  const startKey = habit.startDateKey || todayKey;
  const deadlineKey = habit.deadlineDateKey || addDays(startKey, totalDays);
  const dailyDeadlineTime = habit.dailyDeadlineTime || '20:00';

  const elapsed = Math.max(0, diffDays(startKey, todayKey));
  const dayNumber = Math.min(totalDays, elapsed + 1);
  const sprintPercent = Math.min(100, Math.round((dayNumber / totalDays) * 100));

  const finalDeadlineMs = buildDateTimeMs(deadlineKey, dailyDeadlineTime);
  const goalDiffMs = finalDeadlineMs - nowMs;
  const isGoalExpired = goalDiffMs <= 0;
  const daysLeft = Math.max(0, Math.ceil(goalDiffMs / (24 * 60 * 60 * 1000)));

  const todayDeadlineMs = buildDateTimeMs(todayKey, dailyDeadlineTime);
  const todayDiffMs = todayDeadlineMs - nowMs;
  const isDailyOverdue = !isCompletedToday && todayDiffMs <= 0;

  const goalRemainingText = isGoalExpired
    ? 'Sprint ended'
    : `${formatCountdownSpan(goalDiffMs)} left`;

  const todayDeadlineText = isCompletedToday
    ? `Done before ${dailyDeadlineTime}`
    : isDailyOverdue
    ? `Overdue (${dailyDeadlineTime})`
    : `Due ${dailyDeadlineTime} · ${formatCountdownSpan(todayDiffMs)}`;

  let urgency: GoalTimerStatus['urgency'] = 'on-track';
  if (isCompletedToday) {
    urgency = 'completed';
  } else if (isDailyOverdue || isGoalExpired) {
    urgency = 'overdue';
  } else if (todayDiffMs <= 2 * 60 * 60 * 1000 || daysLeft <= 2) {
    urgency = 'soon';
  }

  return {
    dayNumber,
    totalDays,
    daysLeft,
    sprintPercent,
    goalRemainingText,
    todayDeadlineText,
    isDailyOverdue,
    isGoalExpired,
    urgency,
  };
}

export function isHabitRestDay(habit: HabitGoal, dateKey: string): boolean {
  if (!Array.isArray(habit.restDays) || habit.restDays.length === 0) {
    return false;
  }
  const dayOfWeek = parseDateKey(dateKey).getDay();
  return habit.restDays.includes(dayOfWeek);
}

export function getScheduledHabitsForDate(habits: HabitGoal[], dateKey: string): HabitGoal[] {
  const active = habits.filter((h) => !h.archived);
  return active.filter((h) => !isHabitRestDay(h, dateKey));
}

export function getEffectiveHabitTarget(habit: HabitGoal, lowBatteryMode = false): number {
  if (!lowBatteryMode || habit.target <= 1) {
    return habit.target;
  }
  if (habit.unit === 'h' || habit.unit === 'L') {
    return Math.max(0.5, Number((habit.target * 0.5).toFixed(1)));
  }
  return Math.max(1, Math.round(habit.target * 0.5));
}

export function computeLogStats(
  habits: HabitGoal[],
  entries: Record<string, number>,
  lowBatteryMode = false,
  dateKey?: string
): { completedCount: number; totalGoals: number; percent: number; xpEarned: number } {
  const active = habits.filter((h) => !h.archived);
  if (active.length === 0) {
    return { completedCount: 0, totalGoals: 0, percent: 0, xpEarned: 0 };
  }

  const scheduled = dateKey ? active.filter((h) => !isHabitRestDay(h, dateKey)) : active;

  // If all active habits are scheduled to rest on this date, celebrate/credit any extra logs without penalizing percent
  if (scheduled.length === 0) {
    let bonusCompleted = 0;
    for (const h of active) {
      const val = Math.max(0, Number(entries[h.id] || 0));
      if (val >= getEffectiveHabitTarget(h, lowBatteryMode)) {
        bonusCompleted += 1;
      }
    }
    return {
      completedCount: bonusCompleted,
      totalGoals: 0,
      percent: 100,
      xpEarned: bonusCompleted * 25,
    };
  }

  let completedCount = 0;
  let ratioSum = 0;
  for (const h of scheduled) {
    const val = Math.max(0, Number(entries[h.id] || 0));
    const effectiveTarget = getEffectiveHabitTarget(h, lowBatteryMode);
    const ratio = Math.min(1, val / Math.max(0.001, effectiveTarget));
    ratioSum += ratio;
    if (val >= effectiveTarget) {
      completedCount += 1;
    }
  }

  // Optional extra XP if user logs a resting goal anyway
  let bonusXpCount = 0;
  if (dateKey) {
    for (const h of active) {
      if (isHabitRestDay(h, dateKey)) {
        const val = Math.max(0, Number(entries[h.id] || 0));
        if (val >= getEffectiveHabitTarget(h, lowBatteryMode)) {
          bonusXpCount += 1;
        }
      }
    }
  }

  const totalGoals = scheduled.length;
  const percent = Math.round((ratioSum / totalGoals) * 100);
  const xpEarned =
    (completedCount + bonusXpCount) * 25 + (completedCount === totalGoals ? 50 : 0);
  return { completedCount, totalGoals, percent, xpEarned };
}

export function generateInviteCode(length = 6): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export function hasActivityOnLog(log: DailyLog | undefined): boolean {
  if (!log) return false;
  if (log.percent > 0 || log.completedCount > 0 || (log.focusMinutes || 0) > 0) return true;
  return Object.values(log.entries || {}).some((v) => Number(v) > 0);
}

export function isAllHabitsRestDay(habits: HabitGoal[], dateKey: string): boolean {
  const active = habits.filter((h) => !h.archived);
  if (active.length === 0) return false;
  return active.every((h) => isHabitRestDay(h, dateKey));
}

export function computeRealStreakMetrics(
  logsByDate: Record<string, DailyLog>,
  todayKey: string,
  frozenDateKeys: string[] = [],
  habits: HabitGoal[] = []
): { currentStreak: number; bestStreak: number; totalDays: number } {
  const activeKeys = Object.keys(logsByDate)
    .filter((dk) => hasActivityOnLog(logsByDate[dk]))
    .sort();

  const totalDays = activeKeys.length;
  if (totalDays === 0) {
    return { currentStreak: 0, bestStreak: 0, totalDays: 0 };
  }

  const activeSet = new Set(activeKeys);
  const coveredSet = new Set<string>([...activeKeys, ...frozenDateKeys]);

  // Scheduled full-rest days between earliest logged day and today bridge streaks without penalty
  if (habits.length > 0 && habits.some((h) => !h.archived && (h.restDays?.length || 0) > 0)) {
    const earliest = activeKeys[0];
    let scan = earliest;
    let safety = 0;
    while (scan <= todayKey && safety < 400) {
      if (!coveredSet.has(scan) && isAllHabitsRestDay(habits, scan)) {
        coveredSet.add(scan);
      }
      scan = addDays(scan, 1);
      safety += 1;
    }
  }

  const coveredSorted = Array.from(coveredSet).sort();

  let bestStreak = 1;
  let run = 1;
  for (let i = 1; i < coveredSorted.length; i++) {
    if (addDays(coveredSorted[i - 1], 1) === coveredSorted[i]) {
      run += 1;
      if (run > bestStreak) bestStreak = run;
    } else {
      run = 1;
    }
  }

  let anchor = todayKey;
  if (!coveredSet.has(anchor)) {
    const yesterday = addDays(todayKey, -1);
    if (coveredSet.has(yesterday)) {
      anchor = yesterday;
    } else {
      return { currentStreak: 0, bestStreak, totalDays };
    }
  }

  let currentStreak = 0;
  let cursor = anchor;
  while (coveredSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  // Ensure a lone freeze/rest without active days never counts as a streak
  const hasAnyActiveInChain = activeSet.has(anchor) || currentStreak > 1;
  if (!hasAnyActiveInChain) {
    return { currentStreak: 0, bestStreak, totalDays };
  }

  return { currentStreak, bestStreak: Math.max(bestStreak, currentStreak), totalDays };
}

export function canFreezeYesterday(
  logsByDate: Record<string, DailyLog>,
  todayKey: string,
  frozenDateKeys: string[],
  streakFreezes: number
): boolean {
  if (streakFreezes <= 0) return false;
  const yesterday = addDays(todayKey, -1);
  if (frozenDateKeys.includes(yesterday)) return false;
  if (hasActivityOnLog(logsByDate[yesterday])) return false;

  const twoDaysAgo = addDays(todayKey, -2);
  return hasActivityOnLog(logsByDate[twoDaysAgo]) || frozenDateKeys.includes(twoDaysAgo);
}

export function getPodSprintStatus(
  pod: PodInfo | null,
  todayKey: string
): {
  active: boolean;
  title: string;
  dayNumber: number;
  totalDays: number;
  daysLeft: number;
  targetPercent: number;
} | null {
  if (!pod || !pod.sprintTitle || !pod.sprintStartKey || !pod.sprintDays) {
    return null;
  }
  const totalDays = Math.max(1, pod.sprintDays);
  const elapsed = Math.max(0, diffDays(pod.sprintStartKey, todayKey));
  const dayNumber = Math.min(totalDays, elapsed + 1);
  const daysLeft = Math.max(0, totalDays - elapsed);
  return {
    active: daysLeft > 0,
    title: pod.sprintTitle,
    dayNumber,
    totalDays,
    daysLeft,
    targetPercent: Math.max(1, Math.min(100, pod.sprintTargetPercent || 80)),
  };
}

export function parseHighlightValue(
  highlights: string[] | undefined,
  habitTitle: string,
  unit: string
): number {
  if (!Array.isArray(highlights) || highlights.length === 0) return 0;
  const prefix = `${habitTitle.toLowerCase()}:`;
  const match = highlights.find((h) => h.toLowerCase().startsWith(prefix));
  if (!match) return 0;
  const rawVal = match.slice(prefix.length).trim();
  if (!rawVal || rawVal === '0' || rawVal.startsWith('0 ')) return 0;

  if (unit === 'h') {
    const hm = rawVal.match(/(\d+)\s*h(?:\s*(\d+)\s*m)?/i);
    if (hm) {
      const hours = Number(hm[1] || 0);
      const mins = Number(hm[2] || 0);
      return Number((hours + mins / 60).toFixed(2));
    }
  }

  const cleanedNum = Number(rawVal.replace(/,/g, '').match(/[\d.]+/)?.[0] ?? 0);
  return Number.isFinite(cleanedNum) ? cleanedNum : 0;
}
