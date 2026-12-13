import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  CheckSquare,
  Clock,
  Download,
  Flame,
  Inbox,
  Lightbulb,
  LogIn,
  Menu,
  Moon,
  Pause,
  Play,
  Plus,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Sun,
  Sunrise,
  Target,
  Timer,
  Trophy,
  User as UserIcon,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import { AiProductivityCoachModal } from './components/AiProductivityCoachModal';
import { AndroidEmbedModal } from './components/AndroidEmbedModal';
import { BrainDumpModal } from './components/BrainDumpModal';
import { CommunityView } from './components/CommunityView';
import { DailyMotivationIcon } from './components/DailyMotivationIcon';
import { DottedRadialGauge } from './components/DottedRadialGauge';
import { FocusShieldView } from './components/FocusShieldView';
import { FocusStudioView } from './components/FocusStudioView';
import { FocusTimerModal, formatMmSs } from './components/FocusTimerModal';
import { GoalEditorModal } from './components/GoalEditorModal';
import { HabitCard } from './components/HabitCard';
import { InsightsView } from './components/InsightsView';
import { LeaderboardView } from './components/LeaderboardView';
import { MobileNavDrawer } from './components/MobileNavDrawer';
import { MotivationalCardModal } from './components/MotivationalCardModal';
import { NOTIFICATIONS_STEP, OnboardingModal, StartupStep } from './components/OnboardingModal';
import { PairingModalStep, PodPairingModal } from './components/PodPairingModal';
import { ProductivityView } from './components/ProductivityView';
import { ProUpgradeModal } from './components/ProUpgradeModal';
import { QuickLogModal } from './components/QuickLogModal';
import { SettingsView } from './components/SettingsView';
import { ShareCardModal } from './components/ShareCardModal';
import { StreakModal } from './components/StreakModal';
import { TimerView } from './components/TimerView';
import { TodayProgressBento } from './components/TodayProgressBento';
import { WeekDayProgressStrip } from './components/WeekDayProgressStrip';
import { useHabitStore } from './hooks/useHabitStore';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import {
  RING_PALETTES,
  addDays,
  computeLevelFromXp,
  formatShortDisplayDate,
  getPodSprintStatus,
  getRecentDateKeys,
  getScheduledHabitsForDate,
  isHabitRestDay,
  parseHighlightValue,
} from './lib/gamification';
import { resolveDistractionApps } from './lib/distractions';
import { ProFeatureReason } from './lib/proFeatures';
import { PARTNER_REACTION_PULSES } from './lib/productivityPlus';
import { AppView, HabitGoal, HabitTimeOfDay, PodInvitePreview, VALIDATION_LIMITS } from './types/habit';

const DAILY_MOTIVATION_DATE_KEY = 'podsync_daily_motivation_date';
const STARTUP_SEEN_KEY = 'podsync_startup_seen_v2';

const QUICK_POD_REACTIONS = [
  { emoji: '🔥', label: 'On fire!' },
  { emoji: '👏', label: 'Nice work!' },
  { emoji: '⚡', label: 'Lock in!' },
  { emoji: '💪', label: 'Keep pushing!' },
] as const;

const TIME_OF_DAY_SECTIONS: { id: HabitTimeOfDay; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
  { id: 'anytime', label: 'Anytime' },
];

function formatRelativeActivityTime(createdAtMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - createdAtMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export default function App() {
  const {
    nowMs,
    authReady,
    user,
    cloudLoading,
    authError,
    profile,
    privateInfo,
    activeHabits,
    importantHabits,
    pendingImportantHabits,
    isScheduleLocked,
    isFocusTimerLocked,
    isDistractionsUnlocked,
    activeAlerts,
    dismissAlert,
    sendTestNotification,
    logsByDate,
    selectedLog,
    todayFullLog,
    brainDumpItems,
    yesterdayPercent,
    todayKey,
    selectedDateKey,
    setSelectedDateKey,
    pod,
    partner,
    podActivities,
    nudgeInbox,
    dismissNudgeInboxItem,
    darkMode,
    setDarkMode,
    focusSession,
    startFocusTimer,
    toggleFocusTimerPause,
    resetFocusTimer,
    completeFocusTimerNow,
    dismissFocusTimer,
    streakPopup,
    setStreakPopup,
    canUseFreezeYesterday,
    streakRescueStatus,
    applyStreakFreeze,
    applyTodayStreakFreeze,
    redeemStreakFreezeWithXp,
    signInWithGoogle,
    signOutUser,
    logHabitValue,
    nudgeHabit,
    toggleSubtask,
    saveDailyReflection,
    recordUrgeResisted,
    reportEmergencyBypass,
    addBrainDumpItem,
    toggleBrainDumpItem,
    removeBrainDumpItem,
    saveHabitGoal,
    archiveHabitGoal,
    updateProfilePreferences,
    isPro,
    activateProPlan,
    downgradeToFree,
    toggleDistractionLock,
    addCustomDistraction,
    startPodSprint,
    sendPartnerNudge,
    sendPartnerReaction,
    createPod,
    lookupPodInvite,
    joinPodByCode,
    leavePod,
  } = useHabitStore();

  const [activeView, setActiveView] = useState<AppView>('together');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [motivationalCardsOpen, setMotivationalCardsOpen] = useState(false);
  const [shareCardOpen, setShareCardOpen] = useState(false);
  const [aiCoachOpen, setAiCoachOpen] = useState(false);
  const [androidEmbedOpen, setAndroidEmbedOpen] = useState(false);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('All');
  const [proModalState, setProModalState] = useState<{
    open: boolean;
    reason: ProFeatureReason;
  }>({ open: false, reason: 'general' });
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [brainDumpOpen, setBrainDumpOpen] = useState(false);
  const [focusTimerOpen, setFocusTimerOpen] = useState(false);
  const [focusTimerDefaultHabit, setFocusTimerDefaultHabit] = useState<HabitGoal | null>(null);
  const [nudgeSentToast, setNudgeSentToast] = useState(false);
  const [reactionBarOpen, setReactionBarOpen] = useState(false);
  const [pendingQuickWinDraft, setPendingQuickWinDraft] = useState<{
    body: string;
    badge?: string;
  } | null>(null);
  const [podHubTab, setPodHubTab] = useState<'feed' | 'inbox' | 'challenge'>('feed');
  const [customNudgeInput, setCustomNudgeInput] = useState('');
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitGoal | null>(null);
  const [goalPrefillTitle, setGoalPrefillTitle] = useState('');
  const [pendingBrainDumpConvertId, setPendingBrainDumpConvertId] = useState<string | null>(null);
  const [onboardingState, setOnboardingState] = useState<{ open: boolean; step: StartupStep }>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const hasJoin = Boolean(params.get('join'));
      const seen = localStorage.getItem(STARTUP_SEEN_KEY) === '1';
      return { open: !seen && !hasJoin, step: 0 };
    } catch {
      return { open: false, step: 0 };
    }
  });
  const [pairingState, setPairingState] = useState<{
    open: boolean;
    step: PairingModalStep;
    preview: PodInvitePreview | null;
    code: string;
  }>({
    open: false,
    step: 'choose',
    preview: null,
    code: '',
  });
  const [pendingJoinCode, setPendingJoinCode] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const code = (params.get('join') || '').trim().toUpperCase();
      if (code && /^[A-Z0-9-]{6,16}$/.test(code)) {
        const cleanUrl = `${window.location.pathname}${window.location.hash}`;
        window.history.replaceState({}, '', cleanUrl);
        return code;
      }
    } catch {
      // ignore URL parsing failures
    }
    return '';
  });

  // Resolve incoming ?join=CODE invite link into the "X invited you!" confirmation sheet
  useEffect(() => {
    if (!pendingJoinCode || !authReady) return;
    let active = true;
    const code = pendingJoinCode;

    if (!user) {
      setPairingState({
        open: true,
        step: 'confirm',
        preview: {
          inviteCode: code,
          podId: '',
          ownerId: '',
          ownerName: 'Your partner',
          podName: 'Shared Pod',
        },
        code,
      });
      return;
    }

    void (async () => {
      const res = await lookupPodInvite(code);
      if (!active) return;
      setPendingJoinCode('');
      if (res.ok && res.invite) {
        setPairingState({
          open: true,
          step: 'confirm',
          preview: res.invite,
          code,
        });
      } else {
        setPairingState({
          open: true,
          step: 'enter',
          preview: null,
          code,
        });
      }
    })();

    return () => {
      active = false;
    };
  }, [pendingJoinCode, authReady, user, lookupPodInvite]);

  // Show Daily Motivation popup once per calendar day (after startup onboarding closes)
  useEffect(() => {
    if (onboardingState.open) return;
    try {
      const seenDate = localStorage.getItem(DAILY_MOTIVATION_DATE_KEY);
      if (seenDate !== todayKey) {
        setMotivationalCardsOpen(true);
        localStorage.setItem(DAILY_MOTIVATION_DATE_KEY, todayKey);
      }
    } catch {
      setMotivationalCardsOpen(true);
    }
  }, [todayKey, onboardingState.open]);

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const palette = RING_PALETTES[profile.ringPalette] || RING_PALETTES['emerald-cyan'];
  const levelInfo = computeLevelFromXp(profile.xp);
  const weekDateKeys = useMemo(() => getRecentDateKeys(7, todayKey), [todayKey]);

  const hasPartner = Boolean(pod && partner);
  const effectiveMode: 'together' | 'solo' = activeView === 'together' ? 'together' : 'solo';

  const getPartnerHabitValue = (habit: HabitGoal): number => {
    if (!hasPartner || !partner || partner.lastDateKey !== todayKey) return 0;
    return parseHighlightValue(partner.highlights, habit.title, habit.unit);
  };

  const openPairingModal = (step: PairingModalStep = 'choose') => {
    setPairingState({
      open: true,
      step: step === 'choose' && pod?.inviteCode ? 'code' : step,
      preview: null,
      code: '',
    });
  };

  const openCreateGoal = () => {
    setEditingHabit(null);
    setGoalPrefillTitle('');
    setPendingBrainDumpConvertId(null);
    setGoalModalOpen(true);
  };

  const openEditGoal = (habit: HabitGoal | null) => {
    setEditingHabit(habit);
    setGoalPrefillTitle('');
    setPendingBrainDumpConvertId(null);
    setGoalModalOpen(true);
  };

  const handleConvertBrainDumpToGoal = (text: string, itemId: string) => {
    setBrainDumpOpen(false);
    setEditingHabit(null);
    setGoalPrefillTitle(text);
    setPendingBrainDumpConvertId(itemId);
    setGoalModalOpen(true);
  };

  const openStreakDrawer = () => {
    setStreakPopup({
      open: true,
      streakDays: profile.currentStreak,
      title: `${profile.currentStreak} Day Streak`,
      subtitle:
        hasPartner && partner
          ? `Keep the streak alive together. Both you and ${partner.displayName} log at least one goal each day.`
          : 'Keep your streak alive by logging at least one daily goal.',
    });
  };

  const openFocusTimerForHabit = (habit: HabitGoal | null) => {
    setFocusTimerDefaultHabit(habit);
    setFocusTimerOpen(true);
  };

  const handleJoinCoFocus = (_label: string, minsLeft: number) => {
    const mins = Math.max(5, Math.min(60, minsLeft || 25));
    startFocusTimer(null, mins, 'focus');
    setFocusTimerDefaultHabit(null);
    setFocusTimerOpen(true);
  };

  const handleShareWinToCommunity = (summaryText: string, badge: string) => {
    setPendingQuickWinDraft({ body: summaryText, badge });
    setActiveView('community');
  };

  const podSprint = useMemo(() => getPodSprintStatus(pod, todayKey), [pod, todayKey]);

  const handleQuickPartnerNudge = async (customMsg?: string) => {
    const res = await sendPartnerNudge(
      customMsg || 'Quick nudge: stay locked in on today’s sprint goals!'
    );
    if (res.ok) {
      setNudgeSentToast(true);
      setCustomNudgeInput('');
      window.setTimeout(() => setNudgeSentToast(false), 2500);
    }
    return res;
  };

  const handleQuickReaction = async (emoji: string, label: string) => {
    const res = await sendPartnerReaction(emoji, label);
    if (res.ok) {
      setNudgeSentToast(true);
      window.setTimeout(() => setNudgeSentToast(false), 2200);
    }
  };

  const handleLaunchWeeklyChallenge = async (
    title: string,
    days: number,
    targetPercent: number
  ) => {
    await startPodSprint({ title, days, targetPercent });
  };

  const openBrainDumpCount = useMemo(
    () => brainDumpItems.filter((item) => !item.done).length,
    [brainDumpItems]
  );

  const weeklyUrgeCount = useMemo(
    () =>
      weekDateKeys.reduce(
        (sum, dk) => sum + Number(logsByDate[dk]?.urgeResistedCount || 0),
        0
      ),
    [weekDateKeys, logsByDate]
  );

  const weeklyFocusMinutes = useMemo(
    () =>
      weekDateKeys.reduce(
        (sum, dk) => sum + Number(logsByDate[dk]?.focusMinutes || 0),
        0
      ),
    [weekDateKeys, logsByDate]
  );

  const weeklyAvgPercent = useMemo(() => {
    if (weekDateKeys.length === 0) return 0;
    const total = weekDateKeys.reduce(
      (sum, dk) => sum + Number(logsByDate[dk]?.percent || 0),
      0
    );
    return Math.round(total / weekDateKeys.length);
  }, [weekDateKeys, logsByDate]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    activeHabits.forEach((h) => set.add(h.category || 'General'));
    return ['All', ...Array.from(set)];
  }, [activeHabits]);

  useEffect(() => {
    if (selectedCategoryFilter !== 'All' && !availableCategories.includes(selectedCategoryFilter)) {
      setSelectedCategoryFilter('All');
    }
  }, [availableCategories, selectedCategoryFilter]);

  const filteredActiveHabits = useMemo(() => {
    if (selectedCategoryFilter === 'All') return activeHabits;
    return activeHabits.filter((h) => (h.category || 'General') === selectedCategoryFilter);
  }, [activeHabits, selectedCategoryFilter]);

  const scheduledHabits = useMemo(
    () => getScheduledHabitsForDate(activeHabits, selectedDateKey),
    [activeHabits, selectedDateKey]
  );

  const hasTimeOfDayGroups = useMemo(
    () => filteredActiveHabits.some((h) => h.timeOfDay && h.timeOfDay !== 'anytime'),
    [filteredActiveHabits]
  );

  const groupedHabits = useMemo(() => {
    return TIME_OF_DAY_SECTIONS.map((sec) => ({
      ...sec,
      items: filteredActiveHabits.filter((h) => (h.timeOfDay || 'anytime') === sec.id),
    })).filter((g) => g.items.length > 0);
  }, [filteredActiveHabits]);

  const sprintDaysHitCount = useMemo(() => {
    if (!pod?.sprintStartKey || !podSprint) return 0;
    let hits = 0;
    for (let i = 0; i < podSprint.dayNumber; i++) {
      const dk = addDays(pod.sprintStartKey, i);
      if ((logsByDate[dk]?.percent || 0) >= podSprint.targetPercent) {
        hits += 1;
      }
    }
    return hits;
  }, [pod?.sprintStartKey, podSprint, logsByDate]);

  const lockedAppsSummary = useMemo(
    () => resolveDistractionApps(privateInfo.lockedDistractions).activeLockedApps,
    [privateInfo.lockedDistractions]
  );

  const openProUpgrade = (reason: ProFeatureReason = 'general') => {
    setProModalState({ open: true, reason });
  };

  const habitTitleById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const h of activeHabits) {
      map[h.id] = h.title;
    }
    return map;
  }, [activeHabits]);

  const partnerFocusing = Boolean(partner && partner.focusUntilMs && partner.focusUntilMs > nowMs);
  const partnerFocusMinsLeft =
    partnerFocusing && partner?.focusUntilMs
      ? Math.max(1, Math.ceil((partner.focusUntilMs - nowMs) / 60000))
      : 0;

  const syncCount = useMemo(() => {
    if (effectiveMode === 'solo' || !hasPartner) {
      return selectedLog.completedCount;
    }
    return scheduledHabits.filter((h) => {
      const mine = Number(selectedLog.entries[h.id] || 0);
      const theirs = getPartnerHabitValue(h);
      return mine > 0 && theirs > 0;
    }).length;
  }, [effectiveMode, hasPartner, selectedLog, scheduledHabits, partner, todayKey]);

  const renderTrackerContent = () => (
    <div className="space-y-4 sm:space-y-6">
      {/* Desktop Date Scroller + Actions */}
      <div className="hidden lg:flex flex-wrap xl:flex-nowrap items-center justify-between gap-4">
        <WeekDayProgressStrip
          weekDateKeys={weekDateKeys}
          selectedDateKey={selectedDateKey}
          logsByDate={logsByDate}
          palette={palette}
          variant="desktop"
          onSelectDate={setSelectedDateKey}
        />

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setBrainDumpOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white dark:bg-[#171E1B] border border-slate-200/80 dark:border-slate-800 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 font-num"
          >
            <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
            <span>
              Brain Dump{openBrainDumpCount > 0 ? ` (${openBrainDumpCount})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => openFocusTimerForHabit(null)}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-white dark:bg-[#171E1B] border border-slate-200/80 dark:border-slate-800 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 font-num"
          >
            <Timer className="w-3.5 h-3.5" style={{ color: palette.primary }} />
            <span>
              {focusSession ? formatMmSs(focusSession.remainingSeconds) : 'Focus Timer'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMotivationalCardsOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-white dark:bg-[#171E1B] border border-slate-200/80 dark:border-slate-800 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <DailyMotivationIcon
              primaryColor={palette.primary}
              secondaryColor={palette.secondary}
              size={18}
            />
            <span>Motivation</span>
          </button>
          <button
            type="button"
            onClick={openCreateGoal}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white dark:bg-[#171E1B] border border-slate-200/80 dark:border-slate-800 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>New Goal</span>
          </button>
          <button
            type="button"
            onClick={() => setQuickLogOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white hover:opacity-95 whitespace-nowrap shadow-sm"
            style={{ backgroundColor: palette.primary }}
          >
            <Plus className="w-4 h-4" />
            <span>Quick Check-In</span>
          </button>
        </div>
      </div>

      {/* Main Responsive Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 xl:gap-8 items-start">
        {/* Left / Top Hero Gauge Column */}
        <div className="xl:col-span-5 min-w-0 w-full flex flex-col items-center">
          <DottedRadialGauge
            primaryPercent={selectedLog.percent}
            secondaryPercent={hasPartner && partner ? partner.todayPercent : 0}
            yesterdayPercent={yesterdayPercent}
            palette={palette}
            mode={effectiveMode}
            hasPartner={hasPartner}
            primaryLabel={profile.displayName}
            secondaryLabel={partner?.displayName}
            onPairUpClick={() => openPairingModal('choose')}
          />

          {/* Compact Date Scroller on Mobile */}
          <div className="lg:hidden mt-2 w-full">
            <WeekDayProgressStrip
              weekDateKeys={weekDateKeys}
              selectedDateKey={selectedDateKey}
              logsByDate={logsByDate}
              palette={palette}
              variant="mobile"
              onSelectDate={setSelectedDateKey}
            />
          </div>

          {/* Desktop Today's Progress Summary Card */}
          <div className="hidden xl:flex w-full mt-5 rounded-[24px] bg-[#F7F9F8] dark:bg-[#171E1B] border border-white/80 dark:border-slate-800/80 p-5 items-end justify-between gap-3 shadow-[0_2px_16px_rgba(15,23,42,0.035)]">
            <div>
              <div className="text-[11px] font-semibold tracking-wider uppercase text-slate-400 dark:text-slate-500">
                {formatShortDisplayDate(selectedDateKey)}
              </div>
              <h2 className="mt-0.5 text-[15px] font-bold tracking-[0.1em] uppercase text-slate-700 dark:text-slate-200 font-display">
                Today&apos;s Progress
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {activeHabits.length > 0 && scheduledHabits.length === 0
                  ? 'Scheduled rest day · all goals paused'
                  : effectiveMode === 'together' && hasPartner
                  ? `${syncCount} of ${scheduledHabits.length} goals in sync today`
                  : `${selectedLog.completedCount} of ${scheduledHabits.length} goals reached`}
              </p>
            </div>

            <div className="flex flex-col items-end gap-2">
              <div className="flex items-center gap-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: palette.primary }}
                  />
                  <span>{profile.displayName}</span>
                </span>
                {effectiveMode === 'together' && hasPartner && partner && (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: palette.secondary }}
                    />
                    <span>{partner.displayName}</span>
                  </span>
                )}
              </div>

              {effectiveMode === 'together' && !hasPartner && (
                <button
                  type="button"
                  onClick={() => openPairingModal('choose')}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold text-white"
                  style={{ backgroundColor: palette.primary }}
                >
                  <Plus className="w-3 h-3" />
                  <span>{pod ? `Code: ${pod.inviteCode}` : 'Pair Partner'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right / Bottom Habit Bento Section */}
        <div className="xl:col-span-7 min-w-0 w-full space-y-3.5">
          {/* Clean TODAY'S PROGRESS Section Header matching Screenshot */}
          <div className="flex items-center justify-between gap-3 px-0.5 pt-1">
            <div className="flex items-baseline gap-2.5 min-w-0">
              <h2 className="text-[12px] font-bold tracking-[0.14em] uppercase text-slate-500 dark:text-slate-400 font-display whitespace-nowrap">
                Today&apos;s Progress
              </h2>
              <span className="hidden sm:inline text-xs text-slate-400 dark:text-slate-500 truncate font-num">
                · {formatShortDisplayDate(selectedDateKey)}
              </span>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                {activeHabits.length > 0 && scheduledHabits.length === 0
                  ? 'Rest day'
                  : effectiveMode === 'together' && hasPartner
                  ? `${syncCount}/${scheduledHabits.length} synced`
                  : `${selectedLog.completedCount}/${scheduledHabits.length} done`}
              </span>
              {effectiveMode === 'together' && pod && !hasPartner && (
                <button
                  type="button"
                  onClick={() => openPairingModal('code')}
                  className="xl:hidden inline-flex h-7 items-center gap-1 rounded-full bg-[#F7F9F8] dark:bg-slate-800 px-2.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 shadow-xs whitespace-nowrap shrink-0"
                >
                  <span>Code: {pod.inviteCode}</span>
                </button>
              )}
            </div>
          </div>

          {/* Visual Comparison Bento (Segmented Bar + Dual Concentric Ring + Proportional Dots) */}
          <TodayProgressBento
            habits={activeHabits}
            entries={selectedLog.entries}
            getPartnerHabitValue={getPartnerHabitValue}
            mode={effectiveMode}
            hasPartner={hasPartner}
            partnerName={partner?.displayName}
            myName={profile.displayName}
            selectedDateKey={selectedDateKey}
            todayKey={todayKey}
            palette={palette}
            onQuickAdjust={() => setQuickLogOpen(true)}
            onNudge={nudgeHabit}
            onPairUp={() => openPairingModal('choose')}
          />

          {/* Social Media Focus Shield Status Strip */}
          {lockedAppsSummary.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveView('focus')}
              className="w-full rounded-[22px] bg-[#FAFBF9] dark:bg-[#171E1B] px-4 py-3 flex items-center justify-between gap-3 shadow-[0_2px_12px_rgba(15,23,42,0.03)] hover:bg-white dark:hover:bg-[#1B2420] transition-colors text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    isDistractionsUnlocked
                      ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                      : 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {isDistractionsUnlocked ? (
                    <ShieldCheck className="w-4 h-4" />
                  ) : (
                    <ShieldAlert className="w-4 h-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {isFocusTimerLocked
                      ? 'Focus Sprint Lock Active'
                      : isScheduleLocked
                      ? 'Work Hours Blocker Active'
                      : isDistractionsUnlocked
                      ? 'Distraction Vault Earned'
                      : `${lockedAppsSummary
                          .slice(0, 2)
                          .map((a) => a.name)
                          .join(', ')}${
                          lockedAppsSummary.length > 2
                            ? ` +${lockedAppsSummary.length - 2}`
                            : ''
                        } Blocked`}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-num">
                    {isDistractionsUnlocked
                      ? '10m break pass unlocked · Tap to manage shield'
                      : activeHabits.length === 0
                      ? 'Add an Important goal to gate distracting sites'
                      : `${pendingImportantHabits.length} priority ${
                          pendingImportantHabits.length === 1 ? 'task' : 'tasks'
                        } left · ${Number(todayFullLog.urgeResistedCount || 0) * 15 + Number(todayFullLog.focusMinutes || 0)}m saved today`}
                  </div>
                </div>
              </div>
              <span
                className="h-8 px-3 rounded-xl text-[11px] font-bold text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                style={{ backgroundColor: isDistractionsUnlocked ? palette.primary : '#0F172A' }}
              >
                <Shield className="w-3 h-3" />
                <span>Shield</span>
              </span>
            </button>
          )}

          {/* Active Running Deep Work Timer Bar */}
          {focusSession && (
            <div className="rounded-[22px] bg-[#FAFBF9] dark:bg-[#171E1B] px-4 py-3 flex items-center justify-between gap-3 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
              <button
                type="button"
                onClick={() => setFocusTimerOpen(true)}
                className="flex items-center gap-3 min-w-0 text-left flex-1"
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                  style={{
                    backgroundColor:
                      focusSession.mode === 'break' ? palette.secondary : palette.primary,
                  }}
                >
                  <Timer className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {focusSession.habitTitle}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                    {formatMmSs(focusSession.remainingSeconds)} ·{' '}
                    {focusSession.running ? 'Focusing' : 'Paused'}
                  </div>
                </div>
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={toggleFocusTimerPause}
                  aria-label={focusSession.running ? 'Pause focus timer' : 'Resume focus timer'}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF2EF] dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  {focusSession.running ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setFocusTimerOpen(true)}
                  className="h-9 px-3 rounded-xl text-xs font-bold text-white"
                  style={{ backgroundColor: palette.primary }}
                >
                  Open
                </button>
              </div>
            </div>
          )}

          {/* Shared Pod Sprint, Co-Focus, Live Reactions, Nudge Inbox & Activity Feed (Together mode when paired) */}
          {effectiveMode === 'together' && hasPartner && partner && (
            <div className="rounded-[22px] bg-[#FAFBF9] dark:bg-[#171E1B] px-4 py-3.5 space-y-3 shadow-[0_2px_12px_rgba(15,23,42,0.03)] overflow-hidden">
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: palette.softSecondary, color: palette.secondary }}
                  >
                    {partnerFocusing ? (
                      <Users className="w-4 h-4" />
                    ) : pod?.sprintStake ? (
                      <Trophy className="w-4 h-4" />
                    ) : (
                      <Target className="w-4 h-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {partnerFocusing
                        ? `${partner.displayName} focusing: ${partner.focusLabel || 'Deep Work'}`
                        : podSprint
                        ? podSprint.title
                        : `${partner.displayName} in Pod`}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-num">
                      {partnerFocusing
                        ? `${partnerFocusMinsLeft}m remaining · Live Co-Focus`
                        : podSprint
                        ? `Day ${podSprint.dayNumber}/${podSprint.totalDays} · ${podSprint.targetPercent}% target${
                            pod?.sprintStake ? ` · Stake: ${pod.sprintStake}` : ''
                          }`
                        : `${partner.todayPercent}% today · ${partner.currentStreak}d streak`}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {partnerFocusing && (
                    <button
                      type="button"
                      onClick={() =>
                        handleJoinCoFocus(
                          partner.focusLabel || 'Co-Focus Sprint',
                          partnerFocusMinsLeft
                        )
                      }
                      className="h-9 px-3 rounded-xl text-xs font-bold text-white whitespace-nowrap"
                      style={{ backgroundColor: palette.primary }}
                    >
                      Join
                    </button>
                  )}
                  {nudgeInbox.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setPodHubTab('inbox');
                        setReactionBarOpen(true);
                      }}
                      aria-label={`${nudgeInbox.length} partner nudges in inbox`}
                      className="relative h-9 px-2.5 rounded-xl bg-[#EEF2EF] dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Inbox className="w-3.5 h-3.5" style={{ color: palette.primary }} />
                      <span className="font-num">{nudgeInbox.length}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setReactionBarOpen((v) => !v)}
                    className="h-9 px-3 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 whitespace-nowrap"
                    style={{ backgroundColor: palette.secondary }}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{nudgeSentToast ? 'Sent!' : 'Pulse'}</span>
                  </button>
                </div>
              </div>

              {/* 1-Tap Live Reaction Strip + Active Weekly Challenge Mini Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/50 dark:border-slate-800/80">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {QUICK_POD_REACTIONS.map((rx) => (
                    <button
                      key={rx.label}
                      type="button"
                      onClick={() => void handleQuickReaction(rx.emoji, rx.label)}
                      title={`Send ${rx.emoji} ${rx.label} to ${partner.displayName}`}
                      className="h-7 px-2 rounded-lg bg-[#EEF2EF] dark:bg-slate-800/90 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 transition-colors"
                    >
                      <span>{rx.emoji}</span>
                      <span className="hidden sm:inline">{rx.label.replace('!', '')}</span>
                    </button>
                  ))}
                </div>

                {podSprint ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPodHubTab('challenge');
                      setReactionBarOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold font-num text-slate-600 dark:text-slate-300 hover:underline whitespace-nowrap"
                  >
                    <Trophy className="w-3.5 h-3.5 text-amber-500" />
                    <span>
                      {sprintDaysHitCount}/{podSprint.totalDays}d hit · Pod {Math.round(((todayFullLog.percent || 0) + partner.todayPercent) / 2)}%
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setPodHubTab('challenge');
                      setReactionBarOpen(true);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold whitespace-nowrap hover:underline"
                    style={{ color: palette.primary }}
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    <span>Weekly Challenge</span>
                  </button>
                )}
              </div>

              {reactionBarOpen && (
                <div className="pt-2.5 border-t border-slate-200/60 dark:border-slate-800 space-y-3">
                  {/* Pod Hub Tabs */}
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#EEF2EF] dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setPodHubTab('feed')}
                      className={`h-8 rounded-lg text-[11px] font-bold transition-colors ${
                        podHubTab === 'feed'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Live Feed ({podActivities.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setPodHubTab('inbox')}
                      className={`h-8 rounded-lg text-[11px] font-bold transition-colors ${
                        podHubTab === 'inbox'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Inbox ({nudgeInbox.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setPodHubTab('challenge')}
                      className={`h-8 rounded-lg text-[11px] font-bold transition-colors ${
                        podHubTab === 'challenge'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Challenge
                    </button>
                  </div>

                  {podHubTab === 'feed' && (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {PARTNER_REACTION_PULSES.map((pulse) => (
                          <button
                            key={pulse}
                            type="button"
                            onClick={() => void handleQuickPartnerNudge(pulse)}
                            className="h-8 px-2.5 rounded-xl bg-[#EEF2EF] dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
                          >
                            {pulse}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="text"
                          maxLength={VALIDATION_LIMITS.MAX_NUDGE_MESSAGE}
                          value={customNudgeInput}
                          onChange={(e) => setCustomNudgeInput(e.target.value)}
                          placeholder={`Send ${partner.displayName} a quick note…`}
                          className="min-w-0 flex-1 h-9 rounded-xl bg-[#EEF2EF] dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleQuickPartnerNudge(customNudgeInput)}
                          className="h-9 px-3 rounded-xl text-xs font-bold text-white shrink-0"
                          style={{ backgroundColor: palette.primary }}
                        >
                          Send
                        </button>
                      </div>

                      {podActivities.length === 0 ? (
                        <p className="text-[11px] text-slate-400 py-1">
                          Complete a goal, finish a focus sprint, or send a cheer to populate your live pod feed.
                        </p>
                      ) : (
                        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                          {podActivities.slice(0, 8).map((ev) => (
                            <div
                              key={ev.id}
                              className="flex items-center justify-between gap-2 rounded-xl bg-[#EEF2EF]/75 dark:bg-slate-900/70 px-3 py-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="shrink-0">{ev.emoji}</span>
                                <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                                  {ev.authorName}
                                </span>
                                <span className="text-slate-600 dark:text-slate-300 truncate">
                                  {ev.message}
                                </span>
                              </div>
                              <span className="text-[10px] text-slate-400 font-num whitespace-nowrap shrink-0">
                                {formatRelativeActivityTime(ev.createdAtMs, nowMs)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {podHubTab === 'inbox' && (
                    <div className="space-y-2">
                      {nudgeInbox.length === 0 ? (
                        <p className="text-[11px] text-slate-400 py-1">
                          No incoming partner nudges yet. When {partner.displayName} sends a cheer or nudge, it lands here.
                        </p>
                      ) : (
                        <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                          {nudgeInbox.map((item) => (
                            <div
                              key={item.id}
                              className="rounded-xl bg-[#EEF2EF]/80 dark:bg-slate-900/70 p-2.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                                  {item.emoji ? `${item.emoji} ` : ''}
                                  {item.fromName} ·{' '}
                                  <span className="font-normal text-slate-400 font-num">
                                    {formatRelativeActivityTime(item.createdAtMs, nowMs)}
                                  </span>
                                </div>
                                <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                                  {item.message}
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => void handleQuickReaction('🔥', 'Cheered you back!')}
                                  className="h-7 px-2.5 rounded-lg text-[11px] font-bold text-white whitespace-nowrap"
                                  style={{ backgroundColor: palette.primary }}
                                >
                                  Cheer back
                                </button>
                                <button
                                  type="button"
                                  onClick={() => dismissNudgeInboxItem(item.id)}
                                  aria-label="Dismiss nudge"
                                  className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {podHubTab === 'challenge' && (
                    <div className="space-y-2.5">
                      {podSprint && (
                        <div className="rounded-xl bg-[#EEF2EF]/80 dark:bg-slate-900/70 p-3 space-y-2">
                          <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
                            <span>{podSprint.title}</span>
                            <span className="font-num text-[11px]" style={{ color: palette.primary }}>
                              Day {podSprint.dayNumber}/{podSprint.totalDays}
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-white dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.min(100, Math.round(((todayFullLog.percent || 0) + partner.todayPercent) / 2))}%`,
                                backgroundColor: palette.primary,
                              }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-num">
                            <span>
                              {profile.displayName}: {todayFullLog.percent || 0}% ({sprintDaysHitCount}d ≥{podSprint.targetPercent}%)
                            </span>
                            <span>
                              {partner.displayName}: {partner.todayPercent}%
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        {podSprint ? 'Switch Weekly Challenge' : 'Launch 1-Tap Weekly Challenge'}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handleLaunchWeeklyChallenge('Weekly 80% Sync', 7, 80)
                          }
                          className="rounded-xl bg-[#EEF2EF] dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 p-2.5 text-left transition-colors"
                        >
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            Weekly 80% Sync
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-num">
                            7 days · 80% daily target
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleLaunchWeeklyChallenge('7-Day 100% Week', 7, 100)
                          }
                          className="rounded-xl bg-[#EEF2EF] dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 p-2.5 text-left transition-colors"
                        >
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            7-Day 100% Week
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-num">
                            7 days · Full daily sync
                          </div>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Evening Streak Rescue Alert */}
          {streakRescueStatus.atRisk && (
            <div className="rounded-[22px] bg-[#FAFBF9] dark:bg-[#171E1B] border border-orange-300/70 dark:border-orange-700/60 p-4 space-y-3 shadow-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-500/12 text-orange-500">
                    <Flame className="w-4 h-4 fill-current" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Evening Streak Rescue · {profile.currentStreak}d Streak at Risk
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-num mt-0.5">
                      {streakRescueStatus.hoursLeft}h {streakRescueStatus.minutesLeft}m left before midnight — complete 1 goal or shield today.
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQuickLogOpen(true)}
                  className="h-9 px-3.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5"
                  style={{ backgroundColor: palette.primary }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Quick Check-In</span>
                </button>
                <button
                  type="button"
                  onClick={() => openFocusTimerForHabit(activeHabits[0] || null)}
                  className="h-9 px-3.5 rounded-xl bg-[#EEF2EF] dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5"
                >
                  <Timer className="w-3.5 h-3.5" />
                  <span>15m Focus Sprint</span>
                </button>
                {streakRescueStatus.canFreezeToday && (
                  <button
                    type="button"
                    onClick={() => void applyTodayStreakFreeze()}
                    className="h-9 px-3.5 rounded-xl bg-sky-600 text-xs font-bold text-white inline-flex items-center gap-1.5 hover:bg-sky-700"
                  >
                    <Snowflake className="w-3.5 h-3.5" />
                    <span>Freeze Today ({profile.streakFreezes} left)</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Active Daily Deadline Notification Alerts */}
          {activeAlerts.length > 0 && (
            <div className="space-y-2">
              {activeAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="rounded-2xl bg-[#FAFBF9] dark:bg-[#171E1B] border border-amber-300/70 dark:border-amber-700/60 px-4 py-3 flex items-start justify-between gap-3 shadow-xs"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Bell className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {alert.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {alert.body}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissAlert(alert.id)}
                    aria-label="Dismiss notification"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Category Filter Pills */}
          {activeHabits.length > 0 &&
            (availableCategories.length > 2 ||
              (availableCategories.length === 2 && availableCategories[1] !== 'General')) && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1 shrink-0">
                Filter:
              </span>
              {availableCategories.map((cat) => {
                const active = selectedCategoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategoryFilter(cat)}
                    className={`h-8 px-3.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                      active
                        ? 'text-white shadow-xs'
                        : 'bg-[#FAFBF9] dark:bg-[#171E1B] text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-800'
                    }`}
                    style={active ? { backgroundColor: palette.primary } : undefined}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}

          {filteredActiveHabits.length === 0 ? (
            <div className="rounded-[24px] bg-[#F7F9F8] dark:bg-[#171E1B] border border-white/80 dark:border-slate-800/80 p-8 text-center shadow-[0_2px_16px_rgba(15,23,42,0.035)] space-y-4">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white font-display">
                {activeHabits.length === 0
                  ? 'No productivity goals yet'
                  : `No goals in "${selectedCategoryFilter}"`}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {activeHabits.length === 0
                  ? 'Create your first goal with a 10-day countdown timer, daily deadline notifications, and custom categories like Health, Work, or Mindfulness.'
                  : 'Try selecting "All" or create a new goal tagged with this category.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {activeHabits.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryFilter('All')}
                    className="h-11 px-6 rounded-full bg-slate-200/70 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-white"
                  >
                    Show All Goals
                  </button>
                )}
                <button
                  type="button"
                  onClick={openCreateGoal}
                  className="inline-flex h-11 items-center gap-2 rounded-full px-6 text-xs font-bold text-white shadow-sm hover:opacity-95"
                  style={{ backgroundColor: palette.primary }}
                >
                  <Plus className="w-4 h-4" />
                  <span>Create New Goal</span>
                </button>
              </div>
            </div>
          ) : hasTimeOfDayGroups ? (
            <div className="space-y-5">
              {groupedHabits.map((group) => {
                const GroupIcon =
                  group.id === 'morning'
                    ? Sunrise
                    : group.id === 'afternoon'
                    ? Sun
                    : group.id === 'evening'
                    ? Moon
                    : Clock;
                const scheduledInGroup = group.items.filter(
                  (h) => !isHabitRestDay(h, selectedDateKey)
                );
                const doneInGroup = scheduledInGroup.filter(
                  (h) => Number(selectedLog.entries[h.id] || 0) >= h.target
                ).length;

                return (
                  <div key={group.id} className="space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.12em] uppercase text-slate-500 dark:text-slate-400 font-display">
                        <GroupIcon className="w-3.5 h-3.5" style={{ color: palette.primary }} />
                        <span>{group.label}</span>
                      </span>
                      <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 font-num">
                        {scheduledInGroup.length === 0
                          ? 'Rest day'
                          : `${doneInGroup}/${scheduledInGroup.length} done`}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {group.items.map((habit) => (
                        <HabitCard
                          key={habit.id}
                          habit={habit}
                          myValue={Number(selectedLog.entries[habit.id] || 0)}
                          partnerValue={getPartnerHabitValue(habit)}
                          mode={effectiveMode}
                          hasPartner={hasPartner}
                          palette={palette}
                          myLabel={profile.displayName}
                          partnerLabel={partner?.displayName}
                          fullWidth={false}
                          nowMs={nowMs}
                          todayKey={todayKey}
                          subtaskChecks={selectedLog.subtaskChecks}
                          stackedAfterTitle={
                            habit.stackAfterHabitId
                              ? habitTitleById[habit.stackAfterHabitId]
                              : undefined
                          }
                          onNudge={nudgeHabit}
                          onEdit={openEditGoal}
                          onQuickAdjust={() => setQuickLogOpen(true)}
                          onStartFocus={openFocusTimerForHabit}
                          onToggleSubtask={toggleSubtask}
                          onPairUp={() => openPairingModal('choose')}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}

              {/* Add Custom Goal Card */}
              <button
                type="button"
                onClick={openCreateGoal}
                className="w-full rounded-[24px] border-2 border-dashed border-slate-300/70 dark:border-slate-800 p-4 flex items-center justify-center gap-2 text-slate-500 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-700 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F7F9F8] dark:bg-[#171E1B] shadow-sm">
                  <Plus className="w-4 h-4" />
                </span>
                <span className="text-xs font-semibold">Add Goal + Timer</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredActiveHabits.map((habit, idx) => (
                <HabitCard
                  key={habit.id}
                  habit={habit}
                  myValue={Number(selectedLog.entries[habit.id] || 0)}
                  partnerValue={getPartnerHabitValue(habit)}
                  mode={effectiveMode}
                  hasPartner={hasPartner}
                  palette={palette}
                  myLabel={profile.displayName}
                  partnerLabel={partner?.displayName}
                  fullWidth={idx === 0 && habit.vizType === 'segments'}
                  nowMs={nowMs}
                  todayKey={todayKey}
                  subtaskChecks={selectedLog.subtaskChecks}
                  stackedAfterTitle={
                    habit.stackAfterHabitId ? habitTitleById[habit.stackAfterHabitId] : undefined
                  }
                  onNudge={nudgeHabit}
                  onEdit={openEditGoal}
                  onQuickAdjust={() => setQuickLogOpen(true)}
                  onStartFocus={openFocusTimerForHabit}
                  onToggleSubtask={toggleSubtask}
                  onPairUp={() => openPairingModal('choose')}
                />
              ))}

              {/* Add Custom Goal Card */}
              <button
                type="button"
                onClick={openCreateGoal}
                className="rounded-[24px] border-2 border-dashed border-slate-300/70 dark:border-slate-800 p-5 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-700 hover:text-slate-800 dark:hover:text-slate-200 transition-colors min-h-[132px]"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F7F9F8] dark:bg-[#171E1B] shadow-sm">
                  <Plus className="w-4 h-4" />
                </span>
                <span className="text-xs font-semibold">Add Goal + Timer</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-[100dvh] lg:h-auto lg:min-h-screen overflow-hidden lg:overflow-visible bg-[#E4ECE8] dark:bg-[#0E1311] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Desktop Top Navigation Bar */}
      <header className="hidden lg:block sticky top-0 z-30 bg-[#E4ECE8]/90 dark:bg-[#0E1311]/90 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800/80">
        <div className="w-full max-w-6xl mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveView('together')}
            className="flex items-center gap-2.5 shrink-0 text-left hover:opacity-90 transition-opacity"
          >
            <img
              src="/icon.svg"
              alt="PodSync"
              className="h-8 w-8 rounded-xl shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white font-display whitespace-nowrap">
              PodSync
            </span>
          </button>

          <nav
            aria-label="Primary desktop navigation"
            className="flex items-center gap-0.5 xl:gap-1 overflow-x-auto no-scrollbar"
          >
            {(
              [
                { id: 'together', label: 'Together', icon: Users },
                { id: 'focus', label: 'Shield', icon: Shield },
                { id: 'timer', label: 'Timer', icon: Timer },
                { id: 'studio', label: 'Focus Studio', icon: Workflow },
                { id: 'insights', label: 'Insights', icon: BarChart3 },
                { id: 'solo', label: 'Solo', icon: UserIcon },
                { id: 'community', label: 'Community', icon: Users },
                { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
                { id: 'productivity', label: 'Productivity', icon: Sparkles },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`relative h-9 px-2.5 xl:px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white dark:bg-[#171E1B] text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <Icon
                    className="w-3.5 h-3.5 hidden xl:block shrink-0"
                    style={active ? { color: palette.primary } : undefined}
                  />
                  <span>{item.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-2.5 right-2.5 -bottom-[1px] h-[2px] rounded-full"
                      style={{ backgroundColor: palette.primary }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openStreakDrawer}
              title={`${levelInfo.title} · ${profile.xp} XP`}
              className="h-9 px-2.5 rounded-xl bg-white/80 dark:bg-[#171E1B] border border-slate-200/70 dark:border-slate-800 inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-white font-mono-num hover:bg-white dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-500" />
              <span>{profile.currentStreak}d</span>
              <span className="text-slate-400 font-semibold">· Lv.{levelInfo.level}</span>
            </button>

            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={install}
                aria-label="Install app"
                title="Install PodSync"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/80 dark:bg-[#171E1B] border border-slate-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors"
              >
                <Download className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveView('settings')}
              aria-label="Settings"
              title="Settings"
              className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
                activeView === 'settings'
                  ? 'bg-white dark:bg-[#171E1B] border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'bg-white/80 dark:bg-[#171E1B] border-slate-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              <Settings
                className="w-4 h-4"
                style={activeView === 'settings' ? { color: palette.primary } : undefined}
              />
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => setActiveView('settings')}
                title={cloudLoading ? 'Syncing…' : 'Cloud synced'}
                className="h-9 pl-1.5 pr-3 rounded-xl bg-white/80 dark:bg-[#171E1B] border border-slate-200/70 dark:border-slate-800 inline-flex items-center gap-2 hover:bg-white dark:hover:bg-slate-800 transition-colors"
              >
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                  style={{ backgroundColor: palette.primary }}
                >
                  {profile.displayName.charAt(0).toUpperCase()}
                </span>
                <span className="max-w-[96px] truncate text-xs font-bold text-slate-800 dark:text-white">
                  {profile.displayName}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="h-9 px-3 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity whitespace-nowrap"
                style={{ backgroundColor: palette.primary }}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Compact Top App Bar */}
      <header className="lg:hidden shrink-0 z-30 h-[50px] px-4 bg-[#E4ECE8]/90 dark:bg-[#0E1311]/90 backdrop-blur-md flex items-center justify-between">
        <button
          type="button"
          onClick={() => setActiveView('settings')}
          aria-label="Open profile and settings"
          className="flex h-11 w-11 -ml-1.5 items-center justify-center"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shadow-xs rounded-full"
          >
            <circle cx="14" cy="14" r="14" fill={palette.primary} />
            <circle cx="10.2" cy="11.5" r="1.35" fill="rgba(7, 68, 33, 0.55)" />
            <circle cx="17.8" cy="11.5" r="1.35" fill="rgba(7, 68, 33, 0.55)" />
            <path
              d="M9.6 16.2C10.8 18.2 12.3 19.1 14 19.1C15.7 19.1 17.2 18.2 18.4 16.2"
              stroke="rgba(7, 68, 33, 0.55)"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </svg>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setBrainDumpOpen(true)}
            aria-label="Open quick brain dump"
            className="relative flex h-11 w-11 items-center justify-center text-amber-500"
          >
            <Lightbulb className="w-4 h-4" />
            {openBrainDumpCount > 0 && (
              <span className="absolute top-2 right-1.5 h-2 w-2 rounded-full bg-amber-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMotivationalCardsOpen(true)}
            aria-label="Open daily motivation"
            className="flex h-11 w-11 items-center justify-center"
          >
            <DailyMotivationIcon
              variant="badge"
              shape="circle"
              primaryColor={palette.primary}
              secondaryColor={palette.secondary}
              size={32}
            />
          </button>

          <button
            type="button"
            onClick={openStreakDrawer}
            aria-label="Open streak and badges"
            className="flex h-11 px-2 items-center gap-1 text-xs font-bold text-slate-800 dark:text-white font-mono-num"
          >
            <Flame className="w-4 h-4 text-orange-500 fill-orange-500" />
            <span>{profile.currentStreak}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileNavOpen}
            className="flex h-11 w-11 -mr-2 items-center justify-center rounded-full text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-800/60 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content Area (independent scroll container on mobile so fixed bottom nav never moves) */}
      <main className="flex-1 min-h-0 min-w-0 w-full overflow-y-auto overflow-x-hidden overscroll-y-contain lg:overflow-visible pb-28 lg:pb-12">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-1 lg:pt-6">
          {(activeView === 'together' || activeView === 'solo') && renderTrackerContent()}

          {activeView === 'focus' && (
            <FocusShieldView
              nowMs={nowMs}
              todayKey={todayKey}
              activeHabits={activeHabits}
              importantHabits={importantHabits}
              pendingImportantHabits={pendingImportantHabits}
              todayEntries={logsByDate[todayKey]?.entries || {}}
              todayUrgeCount={Number(todayFullLog.urgeResistedCount || 0)}
              weeklyUrgeCount={weeklyUrgeCount}
              todayFocusMinutes={Number(todayFullLog.focusMinutes || 0)}
              hasPartner={hasPartner}
              isScheduleLocked={isScheduleLocked}
              isFocusTimerLocked={isFocusTimerLocked}
              isDistractionsUnlocked={isDistractionsUnlocked}
              lockedDistractions={privateInfo.lockedDistractions}
              strictLockEnabled={privateInfo.strictLockEnabled}
              lockScheduleEnabled={privateInfo.lockScheduleEnabled}
              lockWindowStart={privateInfo.lockWindowStart}
              lockWindowEnd={privateInfo.lockWindowEnd}
              palette={palette}
              onToggleDistraction={toggleDistractionLock}
              onAddCustomDistraction={addCustomDistraction}
              onToggleStrictLock={(strict) =>
                updateProfilePreferences({ strictLockEnabled: strict })
              }
              onUpdateLockSchedule={(updates) => updateProfilePreferences(updates)}
              onNudgeHabit={nudgeHabit}
              onCompleteHabit={logHabitValue}
              onRecordUrgeResisted={recordUrgeResisted}
              onEmergencyBypass={reportEmergencyBypass}
              onCreateImportantGoal={openCreateGoal}
              onOpenFocusTimer={() => openFocusTimerForHabit(null)}
              onStartFocusForHabit={openFocusTimerForHabit}
            />
          )}

          {activeView === 'timer' && (
            <TimerView
              session={focusSession}
              habits={activeHabits}
              todayEntries={logsByDate[todayKey]?.entries || {}}
              todayFocusMinutes={Number(todayFullLog.focusMinutes || 0)}
              todayKey={todayKey}
              nowMs={nowMs}
              partner={partner}
              palette={palette}
              isPro={isPro}
              onRequirePro={openProUpgrade}
              onStart={startFocusTimer}
              onTogglePause={toggleFocusTimerPause}
              onReset={resetFocusTimer}
              onCompleteNow={completeFocusTimerNow}
              onDismiss={dismissFocusTimer}
              onCreateGoal={openCreateGoal}
            />
          )}

          {activeView === 'studio' && (
            <FocusStudioView
              habits={activeHabits}
              brainDumpItems={brainDumpItems}
              todayFullLog={todayFullLog}
              streak={profile.currentStreak}
              partner={partner}
              focusSession={focusSession}
              isDistractionsUnlocked={isDistractionsUnlocked}
              pendingImportantCount={pendingImportantHabits.length}
              todayKey={todayKey}
              palette={palette}
              onStartFocusTimer={startFocusTimer}
              onOpenFocusTimerModal={openFocusTimerForHabit}
              onOpenTimerView={() => setActiveView('timer')}
              onNudgeHabit={nudgeHabit}
              onOpenShield={() => setActiveView('focus')}
              onOpenBrainDump={() => setBrainDumpOpen(true)}
              onToggleBrainDump={toggleBrainDumpItem}
              onShareWinToCommunity={handleShareWinToCommunity}
              onOpenCreateGoal={openCreateGoal}
            />
          )}

          {activeView === 'insights' && (
            <InsightsView
              profile={profile}
              habits={activeHabits}
              logsByDate={logsByDate}
              todayKey={todayKey}
              nowMs={nowMs}
              pod={pod}
              partner={partner}
              streakFreezes={profile.streakFreezes}
              canFreezeYesterday={canUseFreezeYesterday}
              palette={palette}
              onPairUpClick={() => openPairingModal('choose')}
              onApplyFreeze={applyStreakFreeze}
              onJoinCoFocus={handleJoinCoFocus}
              onStartPodSprint={startPodSprint}
              onSendPartnerNudge={sendPartnerNudge}
              isPro={isPro}
              onRequirePro={openProUpgrade}
              onOpenShareCard={() => setShareCardOpen(true)}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              user={user}
              authError={authError}
              profile={profile}
              privateInfo={privateInfo}
              habits={activeHabits}
              pod={pod}
              partner={partner}
              palette={palette}
              darkMode={darkMode}
              onToggleDarkMode={() => setDarkMode((d) => !d)}
              onSignIn={signInWithGoogle}
              onSignOut={signOutUser}
              onUpdatePreferences={updateProfilePreferences}
              onOpenGoalEditor={openEditGoal}
              onCreatePod={createPod}
              onJoinPod={joinPodByCode}
              onLeavePod={leavePod}
              onBack={() => setActiveView('together')}
              onOpenOnboarding={(step) =>
                setOnboardingState({ open: true, step: step === 3 ? NOTIFICATIONS_STEP : 0 })
              }
              onOpenPairing={(step) => openPairingModal(step)}
              onOpenFocusLock={() => setActiveView('focus')}
              onTestNotification={sendTestNotification}
              isPro={isPro}
              onOpenUpgrade={openProUpgrade}
              onOpenAndroidStudio={() => setAndroidEmbedOpen(true)}
              onOpenAiCoach={() => setAiCoachOpen(true)}
            />
          )}

          {activeView === 'community' && (
            <CommunityView
              user={user}
              profile={profile}
              palette={palette}
              nowMs={nowMs}
              todayPercent={todayFullLog.percent || 0}
              weeklyAvgPercent={weeklyAvgPercent}
              weeklyFocusMinutes={weeklyFocusMinutes}
              pendingQuickWinDraft={pendingQuickWinDraft}
              onConsumeWinDraft={() => setPendingQuickWinDraft(null)}
              onSignIn={signInWithGoogle}
              onJoinCoFocus={handleJoinCoFocus}
              onOpenLeaderboard={() => setActiveView('leaderboard')}
              onOpenPairing={() => openPairingModal('choose')}
            />
          )}

          {activeView === 'leaderboard' && (
            <LeaderboardView
              user={user}
              profile={profile}
              pod={pod}
              partner={partner}
              hasPartner={hasPartner}
              habits={activeHabits}
              logsByDate={logsByDate}
              todayFullLog={todayFullLog}
              todayKey={todayKey}
              palette={palette}
              onSignIn={signInWithGoogle}
              onOpenPairing={() => openPairingModal('choose')}
              onOpenCommunity={() => setActiveView('community')}
            />
          )}

          {activeView === 'productivity' && (
            <ProductivityView
              todayFullLog={todayFullLog}
              openBrainDumpCount={openBrainDumpCount}
              activeHabitsCount={activeHabits.length}
              pendingImportantCount={pendingImportantHabits.length}
              isFocusRunning={Boolean(focusSession?.running)}
              focusRemainingText={focusSession ? formatMmSs(focusSession.remainingSeconds) : ''}
              isPro={isPro}
              palette={palette}
              onOpenAiCoach={() => setAiCoachOpen(true)}
              onOpenStudio={() => setActiveView('studio')}
              onOpenBrainDump={() => setBrainDumpOpen(true)}
              onOpenFocusTimer={() => openFocusTimerForHabit(null)}
              onOpenTimerView={() => setActiveView('timer')}
              onOpenQuickCheckIn={() => setQuickLogOpen(true)}
              onOpenMotivation={() => setMotivationalCardsOpen(true)}
              onOpenCreateGoal={openCreateGoal}
              onOpenShield={() => setActiveView('focus')}
              onOpenAndroidStudio={() => setAndroidEmbedOpen(true)}
              onOpenProUpgrade={() => openProUpgrade('general')}
            />
          )}
        </div>
      </main>

      {/* Mobile Fixed Dark Floating Capsule Dock + Detached Check-In Button */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-3 left-3 right-3 z-40 flex items-center gap-2 pb-[env(safe-area-inset-bottom)] pointer-events-none"
      >
        <div className="pointer-events-auto flex-1 h-[60px] rounded-full bg-[#161B19]/95 dark:bg-[#111614]/95 backdrop-blur-md border border-white/10 shadow-[0_12px_32px_rgba(15,23,42,0.28)] grid grid-cols-4 items-center px-1.5">
          {(
            [
              { id: 'together', label: 'Pod', icon: Users },
              { id: 'timer', label: 'Timer', icon: Timer },
              { id: 'insights', label: 'Stats', icon: BarChart3 },
              { id: 'solo', label: 'Solo', icon: UserIcon },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeView === tab.id;
            const showRunningDot =
              tab.id === 'timer' && Boolean(focusSession?.running) && !active;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveView(tab.id)}
                className={`relative flex flex-col items-center justify-center h-[46px] rounded-full transition-all ${
                  active
                    ? 'text-white shadow-[0_4px_14px_rgba(15,23,42,0.28)]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                style={active ? { backgroundColor: palette.primary } : undefined}
              >
                <Icon className="w-[17px] h-[17px]" />
                <span className="mt-0.5 text-[9.5px] font-semibold tracking-tight whitespace-nowrap">
                  {tab.label}
                </span>
                {showRunningDot && (
                  <span
                    className="absolute top-1.5 right-2.5 h-2 w-2 rounded-full animate-pulse"
                    style={{ backgroundColor: palette.primary }}
                  />
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setQuickLogOpen(true)}
          aria-label="Quick check-in"
          className="pointer-events-auto flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-full text-white shadow-[0_10px_24px_rgba(15,23,42,0.28)] active:scale-95 transition-transform"
          style={{ backgroundColor: palette.primary }}
        >
          <CheckSquare className="w-5 h-5" />
        </button>
      </nav>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-20 lg:bottom-4 left-4 z-50 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
          Offline Mode — Changes saved locally
        </div>
      )}

      {/* Modals */}
      <StreakModal
        open={streakPopup.open}
        onClose={() => setStreakPopup((p) => ({ ...p, open: false }))}
        title={streakPopup.title}
        subtitle={streakPopup.subtitle}
        currentStreak={profile.currentStreak}
        bestStreak={profile.bestStreak}
        xp={profile.xp}
        unlockedBadges={profile.unlockedBadges}
        streakFreezes={profile.streakFreezes}
        canFreezeYesterday={canUseFreezeYesterday}
        canFreezeToday={streakRescueStatus.canFreezeToday}
        onApplyFreeze={applyStreakFreeze}
        onApplyTodayFreeze={applyTodayStreakFreeze}
        onRedeemFreezeWithXp={redeemStreakFreezeWithXp}
        onOpenShareCard={() => setShareCardOpen(true)}
        palette={palette}
      />

      <FocusTimerModal
        open={focusTimerOpen}
        session={focusSession}
        habits={activeHabits}
        defaultHabit={focusTimerDefaultHabit}
        todayEntries={todayFullLog.entries}
        subtaskChecks={todayFullLog.subtaskChecks}
        todayFocusMinutes={todayFullLog.focusMinutes || 0}
        partner={partner}
        nowMs={nowMs}
        palette={palette}
        onClose={() => setFocusTimerOpen(false)}
        onStart={startFocusTimer}
        onTogglePause={toggleFocusTimerPause}
        onReset={resetFocusTimer}
        onCompleteNow={completeFocusTimerNow}
        onDismiss={dismissFocusTimer}
        onToggleSubtask={toggleSubtask}
        onNudgeHabit={nudgeHabit}
        isPro={isPro}
        onRequirePro={openProUpgrade}
      />

      <GoalEditorModal
        open={goalModalOpen}
        habit={editingHabit}
        existingHabits={activeHabits}
        prefillTitle={goalPrefillTitle}
        prefillCategory={selectedCategoryFilter !== 'All' ? selectedCategoryFilter : ''}
        palette={palette}
        onClose={() => {
          setGoalModalOpen(false);
          setGoalPrefillTitle('');
          setPendingBrainDumpConvertId(null);
        }}
        onSave={async (input) => {
          await saveHabitGoal(input);
          if (pendingBrainDumpConvertId) {
            await removeBrainDumpItem(pendingBrainDumpConvertId);
            setPendingBrainDumpConvertId(null);
          }
          setGoalPrefillTitle('');
        }}
        onArchive={archiveHabitGoal}
      />

      <BrainDumpModal
        open={brainDumpOpen}
        items={brainDumpItems}
        palette={palette}
        onClose={() => setBrainDumpOpen(false)}
        onAdd={addBrainDumpItem}
        onToggle={toggleBrainDumpItem}
        onRemove={removeBrainDumpItem}
        onConvertToGoal={handleConvertBrainDumpToGoal}
      />

      <OnboardingModal
        key={onboardingState.open ? `onb-${onboardingState.step}` : 'onb-closed'}
        open={onboardingState.open}
        initialStep={onboardingState.step}
        lockedDistractions={privateInfo.lockedDistractions}
        palette={palette}
        isPro={isPro}
        onClose={() => {
          try {
            localStorage.setItem(STARTUP_SEEN_KEY, '1');
          } catch {
            // ignore storage errors
          }
          setOnboardingState((s) => ({ ...s, open: false }));
        }}
        onSignIn={signInWithGoogle}
        onSaveDistractions={(selected) =>
          updateProfilePreferences({ lockedDistractions: selected })
        }
        onUpdateNotifications={(enabled) =>
          updateProfilePreferences({ notificationsEnabled: enabled })
        }
        onActivatePro={activateProPlan}
      />

      <QuickLogModal
        open={quickLogOpen}
        onClose={() => setQuickLogOpen(false)}
        habits={activeHabits}
        entries={selectedLog.entries}
        subtaskChecks={selectedLog.subtaskChecks}
        initialNote={selectedLog.note}
        initialBlockerTags={selectedLog.blockerTags}
        todayFocusMinutes={selectedLog.focusMinutes || 0}
        todayUrgeCount={selectedLog.urgeResistedCount || 0}
        selectedDateKey={selectedDateKey}
        palette={palette}
        onSetHabitValue={logHabitValue}
        onNudgeHabit={nudgeHabit}
        onToggleSubtask={toggleSubtask}
        onSaveReflection={saveDailyReflection}
      />

      <PodPairingModal
        open={pairingState.open}
        initialStep={pairingState.step}
        initialPreview={pairingState.preview}
        initialCode={pairingState.code}
        user={user}
        pod={pod}
        palette={palette}
        onClose={() => {
          setPendingJoinCode('');
          setPairingState((s) => ({ ...s, open: false }));
        }}
        onSignIn={signInWithGoogle}
        onCreatePod={createPod}
        onLookupInvite={lookupPodInvite}
        onJoinPod={joinPodByCode}
      />

      <MotivationalCardModal
        open={motivationalCardsOpen}
        todayKey={todayKey}
        currentStreak={profile.currentStreak}
        palette={palette}
        onClose={() => setMotivationalCardsOpen(false)}
      />

      <ProUpgradeModal
        open={proModalState.open}
        reason={proModalState.reason}
        isPro={isPro}
        currentBillingCycle={privateInfo.billingCycle === 'monthly' ? 'monthly' : 'annual'}
        proTrialEndsAtMs={privateInfo.proTrialEndsAtMs || 0}
        weeklyUrgeCount={weeklyUrgeCount}
        weeklyFocusMinutes={weeklyFocusMinutes}
        palette={palette}
        onClose={() => setProModalState((s) => ({ ...s, open: false }))}
        onActivatePro={activateProPlan}
        onDowngradeToFree={downgradeToFree}
      />

      <ShareCardModal
        open={shareCardOpen}
        onClose={() => setShareCardOpen(false)}
        profile={profile}
        habits={activeHabits}
        todayLog={todayFullLog}
        weeklyAvgPercent={weeklyAvgPercent}
        weeklyFocusMinutes={weeklyFocusMinutes}
        todayKey={todayKey}
        partner={partner}
        palette={palette}
        onShareToCommunity={handleShareWinToCommunity}
      />

      <AiProductivityCoachModal
        open={aiCoachOpen}
        habits={activeHabits}
        todayEntries={todayFullLog.entries}
        partner={partner}
        streak={profile.currentStreak}
        palette={palette}
        onClose={() => setAiCoachOpen(false)}
        onOpenFocusTimer={() => openFocusTimerForHabit(null)}
      />

      <AndroidEmbedModal
        open={androidEmbedOpen}
        palette={palette}
        onClose={() => setAndroidEmbedOpen(false)}
      />

      <MobileNavDrawer
        open={mobileNavOpen}
        activeView={activeView}
        profile={profile}
        palette={palette}
        darkMode={darkMode}
        isPro={isPro}
        lockedAppsCount={lockedAppsSummary.length}
        openBrainDumpCount={openBrainDumpCount}
        todayFocusMinutes={todayFullLog.focusMinutes || 0}
        onClose={() => setMobileNavOpen(false)}
        onNavigate={(view) => setActiveView(view)}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onOpenUpgrade={() => openProUpgrade('general')}
      />
    </div>
  );
}
