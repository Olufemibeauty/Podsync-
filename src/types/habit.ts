export type HabitIcon =
  | 'moon'
  | 'footprints'
  | 'leaf'
  | 'book'
  | 'droplet'
  | 'dumbbell'
  | 'heart'
  | 'sun'
  | 'zap'
  | 'target'
  | 'star'
  | 'clock'
  | 'shield';

export type HabitVizType = 'segments' | 'donut' | 'dots' | 'bars';

export type RingPaletteId =
  | 'emerald-cyan'
  | 'emerald-berry'
  | 'cobalt-amber'
  | 'violet-coral';

export type AppView =
  | 'together'
  | 'focus'
  | 'timer'
  | 'studio'
  | 'insights'
  | 'solo'
  | 'community'
  | 'leaderboard'
  | 'productivity'
  | 'settings';

export type SoundscapeId = 'off' | 'rain' | 'brown' | 'lofi' | 'cafe';

export type MixerChannelId = Exclude<SoundscapeId, 'off'>;

export type SoundMixLevels = Record<MixerChannelId, number>;

export type HabitTimeOfDay = 'morning' | 'afternoon' | 'evening' | 'anytime';

export interface RingPalette {
  id: RingPaletteId;
  label: string;
  primary: string;
  secondary: string;
  softPrimary: string;
  softSecondary: string;
}

export interface HabitGoal {
  id: string;
  ownerId: string;
  title: string;
  icon: HabitIcon;
  vizType: HabitVizType;
  unit: string;
  target: number;
  step: number;
  durationDays: number;
  startDateKey: string; // YYYY-MM-DD
  deadlineDateKey: string; // YYYY-MM-DD
  dailyDeadlineTime: string; // HH:MM
  isImportant: boolean;
  subtasks: string[];
  stackAfterHabitId?: string;
  timeOfDay?: HabitTimeOfDay;
  restDays?: number[]; // 0 (Sun) .. 6 (Sat)
  category?: string; // Health, Work, Mindfulness, Fitness, Learning, etc.
  sortOrder: number;
  archived: boolean;
}

export interface BrainDumpItem {
  id: string;
  text: string;
  done: boolean;
}

export interface DailyLog {
  ownerId: string;
  dateKey: string; // YYYY-MM-DD
  entries: Record<string, number>;
  completedCount: number;
  totalGoals: number;
  percent: number;
  xpEarned: number;
  subtaskChecks?: string[]; // "${habitId}:${index}"
  focusMinutes?: number;
  note?: string;
  blockerTags?: string[];
  urgeResistedCount?: number;
  lowBatteryMode?: boolean;
  topThreeIds?: string[];
  dailyQuestClaimed?: boolean;
  activityHours?: number[];
}

export interface UserProfile {
  uid: string;
  displayName: string;
  ringPalette: RingPaletteId;
  podId: string;
  xp: number;
  level: number;
  currentStreak: number;
  bestStreak: number;
  totalDays: number;
  unlockedBadges: string[];
  streakFreezes: number;
  frozenDateKeys: string[];
}

export type PlanTier = 'free' | 'pro';
export type BillingCycle = 'monthly' | 'annual';

export interface UserPrivateInfo {
  uid: string;
  email: string;
  notificationsEnabled: boolean;
  reminderTime: string;
  lockedDistractions: string[];
  strictLockEnabled: boolean;
  lockScheduleEnabled: boolean;
  lockWindowStart: string; // HH:MM
  lockWindowEnd: string; // HH:MM
  brainDumpItems: string[]; // Encoded "0|id|text" or "1|id|text" (<= 15 items, <= 120 chars each)
  planTier?: PlanTier;
  billingCycle?: BillingCycle;
  proTrialEndsAtMs?: number;
}

export interface DistractionApp {
  id: string;
  name: string;
  category: string;
  url: string;
  accent: string;
  isCustom?: boolean;
}

export interface PodInfo {
  podId: string;
  name: string;
  inviteCode: string;
  ownerId: string;
  memberCount: number;
  currentStreak: number;
  bestStreak: number;
  totalDays: number;
  sprintTitle?: string;
  sprintDays?: number;
  sprintStartKey?: string;
  sprintTargetPercent?: number;
  sprintStake?: string;
}

export interface PodMemberSummary {
  uid: string;
  displayName: string;
  todayPercent: number;
  completedCount: number;
  totalGoals: number;
  currentStreak: number;
  highlights: string[];
  lastDateKey: string;
  nudgeMessage?: string;
  nudgeFromName?: string;
  nudgeAtMs?: number;
  focusUntilMs?: number;
  focusLabel?: string;
}

export interface PodInvitePreview {
  inviteCode: string;
  podId: string;
  ownerId: string;
  ownerName: string;
  podName: string;
}

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  xpBonus: number;
  icon: 'flame' | 'star' | 'zap' | 'award' | 'users' | 'target' | 'footprints' | 'sun';
}

export interface FocusTimerSession {
  habitId: string | null;
  habitTitle: string;
  durationMinutes: number;
  mode: 'focus' | 'break';
  remainingSeconds: number;
  running: boolean;
  startedAtMs: number | null;
}

export interface DailyMysteryQuest {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  progress: number;
  target: number;
  completed: boolean;
  claimed: boolean;
}

export type PodActivityKind = 'goal' | 'focus' | 'cheer' | 'nudge' | 'challenge';

export interface PodActivityEvent {
  id: string;
  authorId: string;
  authorName: string;
  kind: PodActivityKind;
  emoji: string;
  message: string;
  createdAtMs: number;
}

export interface NudgeInboxItem {
  id: string;
  fromUid: string;
  fromName: string;
  message: string;
  emoji?: string;
  createdAtMs: number;
}

export type CommunityTopic = 'tips' | 'focus' | 'wins' | 'chat';

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  authorLevel: number;
  authorStreak: number;
  topic: CommunityTopic;
  body: string;
  likeCount: number;
  replyCount: number;
  pollOptions?: string[];
  pollCounts?: number[];
  shareBadge?: string;
  createdAtMs: number;
}

export interface CommunityReply {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorLevel: number;
  authorStreak: number;
  body: string;
  createdAtMs: number;
}

export type CoFocusTopic = 'deep-work' | 'study' | 'build' | 'reading';

export interface CoFocusRoom {
  id: string;
  roomId: string;
  hostId: string;
  hostName: string;
  title: string;
  topic: CoFocusTopic;
  durationMinutes: number;
  endsAtMs: number;
  participantCount: number;
}

export interface CoFocusParticipant {
  uid: string;
  displayName: string;
  goalLabel: string;
  joinedAtMs: number;
}

export type LeagueTier = 'bronze' | 'silver' | 'gold' | 'platinum' | 'obsidian';

export interface GlobalStanding {
  uid: string;
  displayName: string;
  xp: number;
  level: number;
  weeklyXp: number;
  weeklyFocusMinutes: number;
  currentStreak: number;
  weekKey: string;
  leagueTier: LeagueTier;
}

export type CommunityReportReason = 'spam' | 'harassment' | 'off-topic' | 'other';

// Validation boundaries synced with firebase-blueprint.json & firestore.rules
export const VALIDATION_LIMITS = {
  MAX_DISPLAY_NAME: 40,
  MAX_HABIT_TITLE: 48,
  MAX_HABIT_UNIT: 16,
  MAX_HABIT_CATEGORY: 32,
  MAX_HABIT_TARGET: 1000000,
  MAX_HABIT_STEP: 100000,
  MIN_DURATION_DAYS: 1,
  MAX_DURATION_DAYS: 365,
  MAX_SUBTASKS: 10,
  MAX_SUBTASK_LENGTH: 60,
  MAX_SUBTASK_CHECKS: 100,
  MAX_NOTE_LENGTH: 240,
  MAX_BLOCKER_TAGS: 5,
  MAX_STREAK_FREEZES: 5,
  MAX_FROZEN_DAYS: 30,
  MAX_NUDGE_MESSAGE: 80,
  MAX_ACTIVITY_MESSAGE: 100,
  MAX_ACTIVITY_EMOJI: 8,
  MAX_LOCKED_DISTRACTIONS: 20,
  MAX_BRAIN_DUMP_ITEMS: 15,
  MAX_BRAIN_DUMP_ENTRY_LENGTH: 120,
  MAX_TOP_THREE: 3,
  MAX_ACTIVITY_HOURS: 30,
  MAX_SPRINT_STAKE: 48,
  MAX_FOCUS_LABEL: 48,
  MAX_ENTRIES_MAP: 30,
  MAX_BADGES: 20,
  MAX_POD_NAME: 48,
  MAX_REST_DAYS: 7,
  MAX_COMMUNITY_POST_BODY: 360,
  MAX_COMMUNITY_REPLY_BODY: 240,
  MAX_POLL_OPTIONS: 4,
  MAX_POLL_OPTION_LENGTH: 48,
  MAX_SHARE_BADGE_LENGTH: 64,
  MAX_COFOCUS_TITLE: 48,
  MAX_COFOCUS_GOAL_LABEL: 48,
  VALID_ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  DATE_KEY_REGEX: /^\d{4}-\d{2}-\d{2}$/,
  WEEK_KEY_REGEX: /^\d{4}-W\d{2}$/,
  REMINDER_TIME_REGEX: /^[0-2][0-9]:[0-5][0-9]$/,
} as const;
