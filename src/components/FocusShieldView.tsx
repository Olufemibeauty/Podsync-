import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Flame,
  GlobeLock,
  Hourglass,
  Lock,
  Plus,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Timer,
  Trash2,
  Unlock,
  X,
  Zap,
} from 'lucide-react';
import {
  generateFilterRules,
  generateHostsBlocklist,
  generateUserscriptBlocker,
  resolveDistractionApps,
} from '../lib/distractions';
import { formatHabitValue, getGoalTimerStatus } from '../lib/gamification';
import { DistractionApp, HabitGoal, RingPalette } from '../types/habit';
import { formatMmSs } from './FocusTimerModal';
import { HabitIconBadge } from './HabitIconBadge';

const URGE_TRIGGERS = ['Habit Reflex', 'Boredom', 'Stress / Avoidance', 'Tired', 'Need Info'] as const;

interface FocusShieldViewProps {
  nowMs: number;
  todayKey: string;
  activeHabits: HabitGoal[];
  importantHabits: HabitGoal[];
  pendingImportantHabits: HabitGoal[];
  todayEntries: Record<string, number>;
  todayUrgeCount?: number;
  weeklyUrgeCount?: number;
  todayFocusMinutes?: number;
  hasPartner?: boolean;
  isScheduleLocked: boolean;
  isFocusTimerLocked?: boolean;
  isDistractionsUnlocked: boolean;
  lockedDistractions: string[];
  strictLockEnabled: boolean;
  lockScheduleEnabled: boolean;
  lockWindowStart: string;
  lockWindowEnd: string;
  palette: RingPalette;
  onToggleDistraction: (idOrEntry: string) => Promise<void>;
  onAddCustomDistraction: (name: string, url: string) => Promise<{ ok: boolean; error?: string }>;
  onToggleStrictLock: (strict: boolean) => Promise<void>;
  onUpdateLockSchedule: (updates: {
    lockScheduleEnabled?: boolean;
    lockWindowStart?: string;
    lockWindowEnd?: string;
  }) => Promise<void>;
  onNudgeHabit: (habit: HabitGoal, direction: 1 | -1) => void;
  onCompleteHabit: (habitId: string, target: number) => void;
  onRecordUrgeResisted: (appName?: string, triggerReason?: string) => void;
  onEmergencyBypass?: (appName: string) => void;
  onCreateImportantGoal: () => void;
  onOpenFocusTimer: () => void;
  onStartFocusForHabit?: (habit: HabitGoal | null) => void;
}

export const FocusShieldView: React.FC<FocusShieldViewProps> = ({
  nowMs,
  todayKey,
  activeHabits,
  importantHabits,
  pendingImportantHabits,
  todayEntries,
  todayUrgeCount = 0,
  weeklyUrgeCount = 0,
  todayFocusMinutes = 0,
  hasPartner = false,
  isScheduleLocked,
  isFocusTimerLocked = false,
  isDistractionsUnlocked,
  lockedDistractions,
  strictLockEnabled,
  lockScheduleEnabled,
  lockWindowStart,
  lockWindowEnd,
  palette,
  onToggleDistraction,
  onAddCustomDistraction,
  onToggleStrictLock,
  onUpdateLockSchedule,
  onNudgeHabit,
  onRecordUrgeResisted,
  onEmergencyBypass,
  onCreateImportantGoal,
  onOpenFocusTimer,
  onStartFocusForHabit,
}) => {
  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [blockedModalApp, setBlockedModalApp] = useState<DistractionApp | null>(null);
  const [urgeSosOpen, setUrgeSosOpen] = useState(false);
  const [sosTargetAppName, setSosTargetAppName] = useState('Facebook');
  const [selectedTrigger, setSelectedTrigger] = useState<string>('Habit Reflex');
  const [sosCountdown, setSosCountdown] = useState<number>(10);
  const [tempUnlockedIds, setTempUnlockedIds] = useState<Record<string, number>>({});
  const [vaultBreakPasses, setVaultBreakPasses] = useState<Record<string, number>>({});
  const [cooldownSeconds, setCooldownSeconds] = useState<number | null>(null);
  const [urgeToast, setUrgeToast] = useState<string | null>(null);
  const [liveTickMs, setLiveTickMs] = useState<number>(nowMs);
  const [enforcerTab, setEnforcerTab] = useState<'userscript' | 'filter' | 'hosts'>('userscript');
  const [enforcerCopied, setEnforcerCopied] = useState(false);

  useEffect(() => {
    setLiveTickMs(nowMs);
  }, [nowMs]);

  const hasActivePass = useMemo(() => {
    return (
      Object.values(tempUnlockedIds).some((exp) => exp > liveTickMs) ||
      Object.values(vaultBreakPasses).some((exp) => exp > liveTickMs)
    );
  }, [tempUnlockedIds, vaultBreakPasses, liveTickMs]);

  useEffect(() => {
    if (!hasActivePass) return;
    const interval = window.setInterval(() => {
      setLiveTickMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [hasActivePass]);

  useEffect(() => {
    setCooldownSeconds(null);
    setSelectedTrigger('Habit Reflex');
  }, [blockedModalApp?.id]);

  useEffect(() => {
    if (cooldownSeconds === null || cooldownSeconds <= 0) return;
    const t = window.setTimeout(() => {
      setCooldownSeconds((prev) => (prev !== null && prev > 0 ? prev - 1 : prev));
    }, 1000);
    return () => window.clearTimeout(t);
  }, [cooldownSeconds]);

  useEffect(() => {
    if (!urgeSosOpen || sosCountdown <= 0) return;
    const t = window.setTimeout(() => {
      setSosCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(t);
  }, [urgeSosOpen, sosCountdown]);

  const { presetsWithState, customApps, activeLockedApps } = useMemo(
    () => resolveDistractionApps(lockedDistractions),
    [lockedDistractions]
  );

  const allApps = useMemo(
    () => [...presetsWithState, ...customApps],
    [presetsWithState, customApps]
  );

  const lockedCount = activeLockedApps.length;
  const minutesSavedToday = todayUrgeCount * 15 + todayFocusMinutes;

  const isTempPassActive = (appId: string) => {
    const expiry = tempUnlockedIds[appId];
    return Boolean(expiry && expiry > liveTickMs);
  };

  const getVaultPassRemainingSecs = (appId: string): number => {
    const expiry = vaultBreakPasses[appId] || tempUnlockedIds[appId];
    if (!expiry || expiry <= liveTickMs) return 0;
    return Math.ceil((expiry - liveTickMs) / 1000);
  };

  const handleAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = await onAddCustomDistraction(customName, customUrl);
    if (!res.ok) {
      setFormError(res.error || 'Could not add distraction.');
      return;
    }
    setCustomName('');
    setCustomUrl('');
  };

  const handleGrantTempPass = (app: DistractionApp) => {
    if (strictLockEnabled || isScheduleLocked || isFocusTimerLocked) return;
    const expiry = Date.now() + 5 * 60 * 1000;
    setTempUnlockedIds((prev) => ({ ...prev, [app.id]: expiry }));
    setLiveTickMs(Date.now());
    setCooldownSeconds(null);
    setBlockedModalApp(null);
    onEmergencyBypass?.(app.name);
  };

  const handleStartVaultBreakPass = (appId: string) => {
    const expiry = Date.now() + 10 * 60 * 1000;
    setVaultBreakPasses((prev) => ({ ...prev, [appId]: expiry }));
    setLiveTickMs(Date.now());
  };

  const handleRelockVaultPass = (appId: string) => {
    setVaultBreakPasses((prev) => {
      const next = { ...prev };
      delete next[appId];
      return next;
    });
    setTempUnlockedIds((prev) => {
      const next = { ...prev };
      delete next[appId];
      return next;
    });
  };

  const handleResistTemptation = (appNameOverride?: string) => {
    const appName = appNameOverride || blockedModalApp?.name || 'Social Media';
    onRecordUrgeResisted(appName, selectedTrigger);
    setBlockedModalApp(null);
    setUrgeSosOpen(false);
    setUrgeToast(`+10 XP · +15m saved! Blocked ${appName} (${selectedTrigger}).`);
    window.setTimeout(() => setUrgeToast(null), 3600);
  };

  const openUrgeSos = () => {
    setSosTargetAppName(activeLockedApps[0]?.name || 'Facebook');
    setSelectedTrigger('Habit Reflex');
    setSosCountdown(10);
    setUrgeSosOpen(true);
  };

  const appOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://podsync.app';

  const enforcerPayload = useMemo(() => {
    if (enforcerTab === 'userscript') {
      return generateUserscriptBlocker(activeLockedApps, appOrigin);
    }
    if (enforcerTab === 'filter') {
      return generateFilterRules(activeLockedApps);
    }
    return generateHostsBlocklist(activeLockedApps);
  }, [enforcerTab, activeLockedApps, appOrigin]);

  const handleCopyEnforcer = async () => {
    try {
      await navigator.clipboard.writeText(enforcerPayload);
      setEnforcerCopied(true);
      window.setTimeout(() => setEnforcerCopied(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleDownloadEnforcer = () => {
    const filename =
      enforcerTab === 'userscript'
        ? 'podsync-social-blocker.user.js'
        : enforcerTab === 'filter'
        ? 'podsync-ublock-adguard-rules.txt'
        : 'podsync-hosts-blocklist.txt';
    const blob = new Blob([enforcerPayload], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const hardLocked = isScheduleLocked || isFocusTimerLocked;
  const topBlockedSummary =
    activeLockedApps.length > 0
      ? activeLockedApps
          .slice(0, 2)
          .map((a) => a.name)
          .join(', ') + (activeLockedApps.length > 2 ? ` +${activeLockedApps.length - 2}` : '')
      : 'None selected';

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[28px] sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white font-display">
            Focus Lock &amp; Social Blocker
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Stop mindless scrolling on Facebook &amp; social feeds until priority tasks are done, and enforce real browser blocks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openUrgeSos}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-slate-900 dark:bg-white px-4 text-xs font-bold text-white dark:text-slate-900 hover:opacity-95 whitespace-nowrap shrink-0"
          >
            <Flame className="w-4 h-4 text-amber-400 dark:text-amber-600" />
            <span>Urge SOS</span>
          </button>

          <button
            type="button"
            onClick={onOpenFocusTimer}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#FAFBF9] dark:bg-[#171E1B] border border-slate-200/80 dark:border-slate-800 px-4 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Timer className="w-4 h-4" style={{ color: palette.primary }} />
            <span>Focus Studio</span>
          </button>

          <button
            type="button"
            onClick={onCreateImportantGoal}
            className="inline-flex h-11 items-center gap-2 rounded-xl px-4 text-xs font-bold text-white shadow-sm hover:opacity-95 whitespace-nowrap shrink-0"
            style={{ backgroundColor: palette.primary }}
          >
            <Plus className="w-4 h-4" />
            <span>New Important Goal</span>
          </button>
        </div>
      </div>

      {urgeToast && (
        <div className="rounded-2xl bg-emerald-500/12 border border-emerald-500/30 px-4 py-3 flex items-center gap-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          <Zap className="w-4 h-4 shrink-0" />
          <span>{urgeToast}</span>
        </div>
      )}

      {/* Temptation Tracker, Time Saved & Shield KPI Strip */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-[22px] bg-[#FAFBF9] dark:bg-[#171E1B] p-3.5 sm:p-4 shadow-[0_2px_14px_rgba(15,23,42,0.03)] min-w-0">
          <div className="text-[10.5px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">
            Blocked Sites
          </div>
          <div className="mt-1 text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white font-num">
            {lockedCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {topBlockedSummary}
          </div>
        </div>

        <div className="rounded-[22px] bg-[#FAFBF9] dark:bg-[#171E1B] p-3.5 sm:p-4 shadow-[0_2px_14px_rgba(15,23,42,0.03)] min-w-0">
          <div className="text-[10.5px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">
            Urges Resisted
          </div>
          <div
            className="mt-1 text-xl sm:text-2xl font-extrabold font-num"
            style={{ color: palette.primary }}
          >
            {todayUrgeCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-num">
            {weeklyUrgeCount} this week · +10 XP
          </div>
        </div>

        <div className="rounded-[22px] bg-[#FAFBF9] dark:bg-[#171E1B] p-3.5 sm:p-4 shadow-[0_2px_14px_rgba(15,23,42,0.03)] min-w-0">
          <div className="text-[10.5px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">
            Time Saved
          </div>
          <div className="mt-1 text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white font-num">
            {minutesSavedToday >= 60
              ? `${(minutesSavedToday / 60).toFixed(1)}h`
              : `${minutesSavedToday}m`}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            Reclaimed today
          </div>
        </div>
      </div>

      {/* Shield Status Hero Card */}
      <div className="rounded-[26px] bg-[#FAFBF9] dark:bg-[#171E1B] p-5 sm:p-6 shadow-[0_4px_20px_rgba(15,23,42,0.035)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                isDistractionsUnlocked
                  ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
              }`}
            >
              {isDistractionsUnlocked ? (
                <ShieldCheck className="w-6 h-6" />
              ) : (
                <ShieldAlert className="w-6 h-6" />
              )}
            </span>

            <div>
              <div className="text-lg font-extrabold text-slate-900 dark:text-white font-display">
                {isFocusTimerLocked
                  ? 'Focus Sprint Lock Active'
                  : isScheduleLocked
                  ? `Work Hours Lock Active (${lockWindowStart}–${lockWindowEnd})`
                  : activeHabits.length === 0
                  ? 'Shield Armed — Add a Priority Goal'
                  : isDistractionsUnlocked
                  ? 'Earned Break Ready'
                  : `Shield Active · ${lockedCount} ${lockedCount === 1 ? 'App' : 'Apps'} Blocked`}
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {isFocusTimerLocked
                  ? 'Your Deep Work Timer is running—social media is locked with no emergency bypass until the session completes.'
                  : isScheduleLocked
                  ? `Scheduled work window (${lockWindowStart} – ${lockWindowEnd}) keeps Facebook and distracting feeds blocked.`
                  : activeHabits.length === 0
                  ? 'Create a productivity goal (and mark it Important) so social media stays gated behind real progress.'
                  : isDistractionsUnlocked
                  ? 'Priority tasks complete! Activate a timed 10-minute break pass on any app below without slipping into a doomscroll.'
                  : importantHabits.length > 0
                  ? `Finish ${pendingImportantHabits.length} important ${
                      pendingImportantHabits.length === 1 ? 'task' : 'tasks'
                    } to earn a 10-minute break pass.`
                  : `Finish ${pendingImportantHabits.length} remaining daily ${
                      pendingImportantHabits.length === 1 ? 'goal' : 'goals'
                    } to earn a 10-minute break pass.`}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/60 dark:border-slate-800">
            <div className="text-left sm:text-right">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Strict No-Bypass Lock
              </div>
              <div className="text-[11px] text-slate-400">
                {strictLockEnabled
                  ? 'Zero emergency passes'
                  : hasPartner
                  ? '5m pass notifies Pod partner'
                  : '5m emergency pass allowed'}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={strictLockEnabled}
              aria-label="Toggle strict distraction lock"
              onClick={() => void onToggleStrictLock(!strictLockEnabled)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                strictLockEnabled ? 'bg-slate-900 dark:bg-white' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                  strictLockEnabled
                    ? 'translate-x-6 bg-white dark:bg-slate-900'
                    : 'translate-x-1 bg-white'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Remaining Important Tasks to Unlock */}
        {activeHabits.length > 0 && pendingImportantHabits.length > 0 && (
          <div className="mt-5 pt-4 border-t border-slate-200/60 dark:border-slate-800 space-y-2.5">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Complete these priority tasks to unlock ({pendingImportantHabits.length} remaining)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {pendingImportantHabits.map((habit) => {
                const val = Number(todayEntries[habit.id] || 0);
                const effTarget = habit.target;
                const timer = getGoalTimerStatus(habit, nowMs, todayKey, false);
                return (
                  <div
                    key={habit.id}
                    className="rounded-2xl bg-[#EEF2EF] dark:bg-slate-900/70 px-3.5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 min-w-0"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                        style={{ backgroundColor: palette.softPrimary, color: palette.primary }}
                      >
                        <HabitIconBadge icon={habit.icon} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {habit.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-num truncate">
                          {formatHabitValue(val, habit.unit)} /{' '}
                          {formatHabitValue(effTarget, habit.unit)} · {timer.todayDeadlineText}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {onStartFocusForHabit && (
                        <button
                          type="button"
                          onClick={() => onStartFocusForHabit(habit)}
                          className="h-9 px-2.5 rounded-xl bg-white dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Timer className="w-3 h-3" style={{ color: palette.primary }} />
                          <span>Focus</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onNudgeHabit(habit, 1)}
                        className="h-9 px-2.5 rounded-xl text-[11px] font-bold text-white whitespace-nowrap"
                        style={{ backgroundColor: palette.primary }}
                      >
                        +{habit.step}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Scheduled Work Hours Lock Card */}
      <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-5 shadow-[0_4px_20px_rgba(15,23,42,0.035)] space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
              style={{ backgroundColor: palette.softPrimary, color: palette.primary }}
            >
              <CalendarClock className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-white font-display">
                Scheduled Work Hours Lock
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {lockScheduleEnabled
                  ? isScheduleLocked
                    ? `Active right now (${lockWindowStart} – ${lockWindowEnd})`
                    : `Scheduled daily (${lockWindowStart} – ${lockWindowEnd})`
                  : 'Keep Facebook & social feeds locked automatically during work hours'}
              </div>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={lockScheduleEnabled}
            aria-label="Toggle scheduled work hours lock"
            onClick={() => void onUpdateLockSchedule({ lockScheduleEnabled: !lockScheduleEnabled })}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
              lockScheduleEnabled ? '' : 'bg-slate-300 dark:bg-slate-700'
            }`}
            style={lockScheduleEnabled ? { backgroundColor: palette.primary } : undefined}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                lockScheduleEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {lockScheduleEnabled && (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="min-w-0">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1 truncate">
                Window Starts
              </label>
              <input
                type="time"
                value={lockWindowStart}
                onChange={(e) => void onUpdateLockSchedule({ lockWindowStart: e.target.value })}
                className="w-full min-w-0 h-11 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3 text-xs font-bold text-slate-900 dark:text-white font-num focus:outline-none"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1 truncate">
                Window Ends
              </label>
              <input
                type="time"
                value={lockWindowEnd}
                onChange={(e) => void onUpdateLockSchedule({ lockWindowEnd: e.target.value })}
                className="w-full min-w-0 h-11 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3 text-xs font-bold text-slate-900 dark:text-white font-num focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* Distraction Apps & Dopamine Vault Grid */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between px-0.5">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white font-display">
            Social Media &amp; Distraction Vault
          </h2>
          <span className="text-xs text-slate-400 font-num">{lockedCount} locked</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {allApps.map((app) => {
            const passSecs = getVaultPassRemainingSecs(app.id);
            const passActive = passSecs > 0;
            const isEffectivelyLocked =
              app.locked && !isDistractionsUnlocked && !isTempPassActive(app.id);

            return (
              <div
                key={app.id}
                className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 shadow-[0_4px_20px_rgba(15,23,42,0.035)] flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold text-white font-display"
                      style={{ backgroundColor: app.accent }}
                    >
                      {app.name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {app.name}
                      </div>
                      <div className="text-xs text-slate-400 truncate font-num">
                        {app.category} ·{' '}
                        {passActive
                          ? `Break ${formatMmSs(passSecs)}`
                          : isEffectivelyLocked
                          ? 'Blocked'
                          : app.locked
                          ? 'Earned'
                          : 'Unrestricted'}
                      </div>
                    </div>
                  </div>

                  {app.isCustom ? (
                    <button
                      type="button"
                      onClick={() => void onToggleDistraction(app.id)}
                      aria-label={`Remove ${app.name}`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={app.locked}
                      aria-label={`Lock ${app.name}`}
                      onClick={() => void onToggleDistraction(app.id)}
                      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                        app.locked ? '' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                      style={app.locked ? { backgroundColor: palette.primary } : undefined}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                          app.locked ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  )}
                </div>

                {isEffectivelyLocked ? (
                  <button
                    type="button"
                    onClick={() => setBlockedModalApp(app)}
                    className="w-full h-11 rounded-xl bg-[#EEF2EF] dark:bg-slate-800/80 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5 text-amber-500" />
                    <span>Blocked · Finish Tasks to Open</span>
                  </button>
                ) : app.locked && !passActive ? (
                  <button
                    type="button"
                    onClick={() => handleStartVaultBreakPass(app.id)}
                    className="w-full h-11 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap"
                    style={{ backgroundColor: palette.primary }}
                  >
                    <Hourglass className="w-3.5 h-3.5" />
                    <span>Start 10m Break Pass</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <a
                      href={app.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 h-11 rounded-xl border border-slate-200/80 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap px-3"
                    >
                      <Unlock className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span className="truncate">
                        {passActive ? `Open (${formatMmSs(passSecs)})` : `Open ${app.name}`}
                      </span>
                      <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                    </a>
                    {passActive && (
                      <button
                        type="button"
                        onClick={() => handleRelockVaultPass(app.id)}
                        aria-label={`End break pass and re-lock ${app.name}`}
                        className="h-11 px-3 rounded-xl bg-[#EEF2EF] dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                      >
                        Re-lock
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Real Browser & Device Enforcement Pack */}
      <section className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-5 shadow-[0_4px_20px_rgba(15,23,42,0.035)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
              style={{ backgroundColor: palette.softSecondary, color: palette.secondary }}
            >
              <GlobeLock className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white font-display">
                Block Facebook Everywhere in Your Browser &amp; Device
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                Web apps can&apos;t close other browser tabs directly—export your live blocklist ({lockedCount} locked sites) into your browser blocker, AdGuard/uBlock, or system hosts file for 100% real enforcement.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#EEF2EF] dark:bg-slate-900">
          {(
            [
              { id: 'userscript', label: 'Browser Script' },
              { id: 'filter', label: 'uBlock / AdGuard' },
              { id: 'hosts', label: 'System Hosts' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setEnforcerTab(tab.id)}
              className={`h-9 rounded-lg text-[11px] sm:text-xs font-bold transition-colors truncate px-2 ${
                enforcerTab === tab.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-[#EEF2EF]/80 dark:bg-slate-900/80 p-3.5 space-y-2.5">
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {enforcerTab === 'userscript'
              ? '1. Install Tampermonkey (Chrome/Edge/Firefox) or Userscripts (Safari on Mac/iPhone). 2. Import this script—visiting Facebook or any locked site immediately replaces the feed with your PodSync Focus Gate.'
              : enforcerTab === 'filter'
              ? 'Open uBlock Origin ("My filters") on desktop or AdGuard / NextDNS on mobile & paste these rules to block every selected distraction domain instantly.'
              : 'Append to /etc/hosts (macOS/Linux) or C:\\Windows\\System32\\drivers\\etc\\hosts (Windows Admin) to block these domains across every browser and desktop app.'}
          </p>

          <pre className="max-h-36 overflow-auto rounded-xl bg-white dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 p-3 text-[11px] text-slate-700 dark:text-slate-300 font-mono whitespace-pre-wrap break-all">
            {enforcerPayload}
          </pre>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadEnforcer}
              disabled={lockedCount === 0}
              className="h-10 px-4 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 disabled:opacity-40"
              style={{ backgroundColor: palette.primary }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {enforcerTab === 'userscript'
                  ? 'Download .user.js'
                  : enforcerTab === 'filter'
                  ? 'Download Filter Rules'
                  : 'Download hosts.txt'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyEnforcer()}
              disabled={lockedCount === 0}
              className="h-10 px-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              {enforcerCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Add Custom Distraction */}
      <section className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-5 shadow-[0_4px_20px_rgba(15,23,42,0.035)] space-y-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white font-display">
            Block Another Distraction Website or Web App
          </h3>
          <p className="text-xs text-slate-400">
            Add any social feed, forum, or video site (e.g. threads.net, news.ycombinator.com) to gate behind your goals.
          </p>
        </div>

        <form onSubmit={handleAddCustom} className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2.5">
          <input
            type="text"
            value={customName}
            maxLength={28}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="App name (e.g. Threads)"
            className="h-11 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3.5 text-xs font-medium text-slate-900 dark:text-white focus:outline-none"
          />
          <input
            type="text"
            value={customUrl}
            maxLength={80}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="Website URL (e.g. threads.net)"
            className="h-11 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3.5 text-xs font-medium text-slate-900 dark:text-white focus:outline-none"
          />
          <button
            type="submit"
            className="h-11 px-5 rounded-xl text-xs font-bold text-white whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5"
            style={{ backgroundColor: palette.primary }}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Lock Site</span>
          </button>
        </form>
        {formError && <p className="text-xs text-rose-500 font-medium">{formError}</p>}
      </section>

      {/* Urge SOS / Caught Myself Reaching for Social Media Modal */}
      {urgeSosOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs sm:p-4"
          onClick={() => setUrgeSosOpen(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] bg-[#FAFBF9] dark:bg-[#171E1B] p-6 shadow-2xl space-y-5 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setUrgeSosOpen(false)}
              aria-label="Close Urge SOS"
              className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center pt-1">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
                <Shield className="w-6 h-6" />
              </span>
              <h2 className="mt-3 text-xl font-extrabold text-slate-900 dark:text-white font-display">
                Pause Before You Scroll
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Name the urge, take a breath, and reclaim 15 minutes of deep focus.
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Which app tempted you?
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(activeLockedApps.length > 0
                  ? activeLockedApps.slice(0, 6)
                  : [{ id: 'facebook', name: 'Facebook' }]
                ).map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => setSosTargetAppName(app.name)}
                    className={`h-8 px-3 rounded-xl text-xs font-bold transition-colors ${
                      sosTargetAppName === app.name
                        ? 'text-white'
                        : 'bg-[#EEF2EF] dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                    style={
                      sosTargetAppName === app.name
                        ? { backgroundColor: palette.primary }
                        : undefined
                    }
                  >
                    {app.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                What triggered the urge?
              </div>
              <div className="flex flex-wrap gap-1.5">
                {URGE_TRIGGERS.map((tr) => (
                  <button
                    key={tr}
                    type="button"
                    onClick={() => setSelectedTrigger(tr)}
                    className={`h-8 px-3 rounded-xl text-xs font-semibold transition-colors ${
                      selectedTrigger === tr
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-[#EEF2EF] dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tr}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-[#EEF2EF] dark:bg-slate-900 p-3.5 text-center">
              {sosCountdown > 0 ? (
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200 font-num">
                  Inhale slowly… urge wave fades in {sosCountdown}s
                </div>
              ) : (
                <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  Reset complete — ready to get back to work!
                </div>
              )}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => handleResistTemptation(sosTargetAppName)}
                className="w-full h-11 rounded-full text-xs font-bold text-white flex items-center justify-center gap-1.5"
                style={{ backgroundColor: palette.primary }}
              >
                <Zap className="w-4 h-4" />
                <span>Log Urge Resisted (+10 XP · +15m Saved)</span>
              </button>

              {onStartFocusForHabit && (
                <button
                  type="button"
                  onClick={() => {
                    handleResistTemptation(sosTargetAppName);
                    onStartFocusForHabit(pendingImportantHabits[0] || activeHabits[0] || null);
                  }}
                  className="w-full h-10 rounded-full bg-[#EEF2EF] dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5"
                >
                  <Timer className="w-3.5 h-3.5" />
                  <span>Resist &amp; Launch Focus Timer</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Blocked Distraction Gate Modal (Anti-Cheat) */}
      {blockedModalApp && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs sm:p-4"
          onClick={() => setBlockedModalApp(null)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] bg-[#FAFBF9] dark:bg-[#171E1B] p-6 shadow-2xl space-y-5 relative max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setBlockedModalApp(null)}
              aria-label="Close"
              className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-col items-center text-center pt-2">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <Lock className="w-7 h-7" />
              </span>
              <h2 className="mt-3 text-xl font-extrabold text-slate-900 dark:text-white font-display">
                {blockedModalApp.name} is Blocked
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">
                {isFocusTimerLocked
                  ? 'Your Focus Studio session is active—stay locked in until the timer completes.'
                  : isScheduleLocked
                  ? `Your scheduled work lock (${lockWindowStart}–${lockWindowEnd}) is active right now.`
                  : activeHabits.length === 0
                  ? 'Add a priority goal and finish it today to earn a 10-minute break pass.'
                  : `Finish ${pendingImportantHabits.length} priority ${
                      pendingImportantHabits.length === 1 ? 'goal' : 'goals'
                    } before unlocking ${blockedModalApp.name}.`}
              </p>
            </div>

            {/* Trigger reflection */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Why do you want to open {blockedModalApp.name}?
              </div>
              <div className="flex flex-wrap gap-1.5">
                {URGE_TRIGGERS.map((tr) => (
                  <button
                    key={tr}
                    type="button"
                    onClick={() => setSelectedTrigger(tr)}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold transition-colors ${
                      selectedTrigger === tr
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-[#EEF2EF] dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tr}
                  </button>
                ))}
              </div>
            </div>

            {pendingImportantHabits.length > 0 ? (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {pendingImportantHabits.map((h) => {
                  const val = Number(todayEntries[h.id] || 0);
                  const effTarget = h.target;
                  return (
                    <div
                      key={h.id}
                      className="rounded-2xl bg-[#EEF2EF] dark:bg-slate-900 px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {h.title}
                        </div>
                        <div className="text-[11px] text-slate-500 font-num">
                          {formatHabitValue(val, h.unit)} / {formatHabitValue(effTarget, h.unit)} ·{' '}
                          <Clock className="inline w-3 h-3 mr-0.5" />
                          {h.dailyDeadlineTime}
                        </div>
                      </div>
                      {onStartFocusForHabit && (
                        <button
                          type="button"
                          onClick={() => {
                            setBlockedModalApp(null);
                            onStartFocusForHabit(h);
                          }}
                          className="h-9 px-3 rounded-xl text-[11px] font-bold text-white whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                          style={{ backgroundColor: palette.primary }}
                        >
                          <Timer className="w-3 h-3" />
                          <span>Focus</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setBlockedModalApp(null);
                  onCreateImportantGoal();
                }}
                className="w-full h-11 rounded-full text-xs font-bold text-white"
                style={{ backgroundColor: palette.primary }}
              >
                Create Important Goal
              </button>
            )}

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleResistTemptation()}
                className="w-full h-11 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Resist &amp; Return to Work (+10 XP · +15m Saved)</span>
              </button>

              {!strictLockEnabled && !hardLocked && activeHabits.length > 0 && (
                <>
                  {cooldownSeconds === null ? (
                    <button
                      type="button"
                      onClick={() => setCooldownSeconds(15)}
                      className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white"
                    >
                      Emergency 5-Minute Pass (15s Cooldown
                      {hasPartner ? ' · Notifies Partner' : ''})
                    </button>
                  ) : cooldownSeconds > 0 ? (
                    <div className="w-full py-2 text-center text-xs font-bold text-amber-600 dark:text-amber-400 font-num">
                      Pause &amp; breathe… unlock ready in {cooldownSeconds}s
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleGrantTempPass(blockedModalApp)}
                      className="w-full h-10 rounded-full border border-amber-400/70 bg-amber-50 dark:bg-amber-950/30 text-xs font-bold text-amber-700 dark:text-amber-300"
                    >
                      Confirm 5-Minute Emergency Pass
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
