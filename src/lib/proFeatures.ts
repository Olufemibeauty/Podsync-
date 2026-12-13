import { BillingCycle, RingPaletteId, SoundscapeId } from '../types/habit';

export const FREE_MAX_ACTIVE_GOALS = 3;
export const FREE_MAX_LOCKED_APPS = 3;

export const FREE_SOUNDSCAPES: readonly SoundscapeId[] = ['off', 'rain'];
export const FREE_PALETTES: readonly RingPaletteId[] = ['emerald-berry', 'emerald-cyan'];

export type ProFeatureReason =
  | 'general'
  | 'unlimited-goals'
  | 'unlimited-shield'
  | 'strict-lock'
  | 'schedule-lock'
  | 'deep-insights'
  | 'studio-audio'
  | 'ring-palettes'
  | 'sprint-wager'
  | 'streak-freeze';

export const PRO_PRICING = {
  annual: {
    monthlyLabel: '$3.99',
    billedLabel: '$47.88/yr',
    saveLabel: 'Save 43%',
    yearlyTotal: 47.88,
  },
  monthly: {
    monthlyLabel: '$6.99',
    billedLabel: 'Billed monthly',
    saveLabel: 'Flexible',
    yearlyTotal: 83.88,
  },
} as const;

export const PRO_REASON_COPY: Record<
  ProFeatureReason,
  { title: string; subtitle: string }
> = {
  general: {
    title: 'Turn focus discipline into an unfair advantage',
    subtitle:
      'Enforce unbreakable distraction locks, track 84-day focus curves, and protect your streaks.',
  },
  'unlimited-goals': {
    title: 'Unlock Unlimited Goals & Habit Chains',
    subtitle: `Free plan tracks up to ${FREE_MAX_ACTIVE_GOALS} active goals. Upgrade to PodSync Pro to build unlimited goals, stacks, and 2x XP combos.`,
  },
  'unlimited-shield': {
    title: 'Lock Unlimited Distracting Websites & Apps',
    subtitle: `Free plan blocks up to ${FREE_MAX_LOCKED_APPS} apps. Upgrade to lock every feed, forum, and video site behind your important tasks.`,
  },
  'strict-lock': {
    title: 'Enforce Strict No-Bypass Lock Mode',
    subtitle:
      'Remove the 5-minute emergency bypass so distracting sites stay truly unreachable until priority work is finished.',
  },
  'schedule-lock': {
    title: 'Automate Work-Hours Focus Scheduling',
    subtitle:
      'Automatically lock distracting sites during your daily deep-work hours—even before you check your tasks.',
  },
  'deep-insights': {
    title: 'Unlock 30-Day Trends, 84-Day Grid & Peak Energy',
    subtitle:
      'Discover the exact hours your brain completes tasks fastest and inspect your 12-week consistency heatmap.',
  },
  'studio-audio': {
    title: 'Unlock Full Ambient Soundscapes & Expanded Studio',
    subtitle:
      'Mask office or home noise with Deep Brown Noise, Warm Focus Drone, Studio Hum, and fullscreen Focus Studio.',
  },
  'ring-palettes': {
    title: 'Unlock Signature Dual-Color Ring Themes',
    subtitle:
      'Personalize your progress rings with Cobalt & Amber and Violet & Coral alongside custom streak protection.',
  },
  'sprint-wager': {
    title: 'Add Friendly Stakes to Shared Pod Sprints',
    subtitle:
      'Raise commitment with your partner by attaching real-world rewards or wagers to multi-day pod sprints.',
  },
  'streak-freeze': {
    title: 'Expand Your Streak Freeze Vault',
    subtitle:
      'Receive +2 bonus Streak Freezes immediately and protect uninterrupted streaks through travel or recovery days.',
  },
};

export interface ProComparisonRow {
  feature: string;
  free: string;
  pro: string;
}

export const PRO_COMPARISON_ROWS: ProComparisonRow[] = [
  {
    feature: 'Active goals & habit stacks',
    free: `Up to ${FREE_MAX_ACTIVE_GOALS}`,
    pro: 'Unlimited',
  },
  {
    feature: 'Blocked distraction apps & URLs',
    free: `Up to ${FREE_MAX_LOCKED_APPS}`,
    pro: 'Unlimited',
  },
  {
    feature: 'Strict Lock & Work-Hours Schedule',
    free: 'Manual only',
    pro: 'Full enforcement',
  },
  {
    feature: 'Trends, 84-Day Grid & Peak Window',
    free: '7-day view',
    pro: '84-day + Peak Energy',
  },
  {
    feature: 'Ambient Focus Studio audio',
    free: 'Silent & Rain',
    pro: 'All 5 soundscapes + Fullscreen',
  },
  {
    feature: 'Signature Ring Themes & Streak Freezes',
    free: '2 themes · 1 Freeze',
    pro: 'All themes + 3x Freezes',
  },
];

export function isPaletteProOnly(id: RingPaletteId): boolean {
  return !FREE_PALETTES.includes(id);
}

export function isSoundscapeProOnly(id: SoundscapeId): boolean {
  return !FREE_SOUNDSCAPES.includes(id);
}

export function computeFocusRoi(weeklyHoursReclaimed: number, billingCycle: BillingCycle) {
  const safeHours = Math.max(1, Math.min(30, Math.round(weeklyHoursReclaimed)));
  const yearlyHours = safeHours * 52;
  const fullDaysSaved = Number((yearlyHours / 24).toFixed(1));
  const yearlyCost = PRO_PRICING[billingCycle].yearlyTotal;
  const costPerHour = Number((yearlyCost / yearlyHours).toFixed(2));
  return {
    weeklyHours: safeHours,
    yearlyHours,
    fullDaysSaved,
    costPerHour,
  };
}
