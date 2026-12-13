import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BellOff,
  Check,
  Clock,
  Info,
  Lock,
  Minus,
  Monitor,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatHabitValue, getGoalTimerStatus } from '../lib/gamification';
import { ProFeatureReason, isSoundscapeProOnly } from '../lib/proFeatures';
import {
  DEFAULT_SOUND_MIX,
  MIXER_CHANNELS,
  SOUNDSCAPE_OPTIONS,
  ambientSoundEngine,
} from '../lib/soundscapes';
import {
  FocusTimerSession,
  HabitGoal,
  MixerChannelId,
  PodMemberSummary,
  RingPalette,
  SoundMixLevels,
  SoundscapeId,
} from '../types/habit';
import { formatMmSs } from './FocusTimerModal';
import { HabitIconBadge } from './HabitIconBadge';

const TIMER_PREFS_KEY = 'podsync_timer_prefs_v1';

interface TimerPrefs {
  focusMins: number;
  shortBreakMins: number;
  longBreakMins: number;
  intervals: number;
  dndEnabled: boolean;
  aodEnabled: boolean;
}

const DEFAULT_TIMER_PREFS: TimerPrefs = {
  focusMins: 25,
  shortBreakMins: 5,
  longBreakMins: 15,
  intervals: 4,
  dndEnabled: true,
  aodEnabled: false,
};

function loadTimerPrefs(): TimerPrefs {
  try {
    const raw = localStorage.getItem(TIMER_PREFS_KEY);
    if (!raw) return DEFAULT_TIMER_PREFS;
    const parsed = JSON.parse(raw) as Partial<TimerPrefs>;
    return {
      focusMins: Math.max(5, Math.min(90, Number(parsed.focusMins) || 25)),
      shortBreakMins: Math.max(1, Math.min(30, Number(parsed.shortBreakMins) || 5)),
      longBreakMins: Math.max(5, Math.min(45, Number(parsed.longBreakMins) || 15)),
      intervals: Math.max(2, Math.min(8, Number(parsed.intervals) || 4)),
      dndEnabled: typeof parsed.dndEnabled === 'boolean' ? parsed.dndEnabled : true,
      aodEnabled: Boolean(parsed.aodEnabled),
    };
  } catch {
    return DEFAULT_TIMER_PREFS;
  }
}

interface TimerViewProps {
  session: FocusTimerSession | null;
  habits: HabitGoal[];
  todayEntries: Record<string, number>;
  todayFocusMinutes: number;
  todayKey: string;
  nowMs: number;
  partner: PodMemberSummary | null;
  palette: RingPalette;
  isPro: boolean;
  onRequirePro: (reason: ProFeatureReason) => void;
  onStart: (habit: HabitGoal | null, durationMinutes: number, mode: 'focus' | 'break') => void;
  onTogglePause: () => void;
  onReset: () => void;
  onCompleteNow: () => void;
  onDismiss: () => void;
  onCreateGoal: () => void;
}

export const TimerView: React.FC<TimerViewProps> = ({
  session,
  habits,
  todayEntries,
  todayFocusMinutes,
  todayKey,
  nowMs,
  partner,
  palette,
  isPro,
  onRequirePro,
  onStart,
  onTogglePause,
  onReset,
  onCompleteNow,
  onDismiss,
  onCreateGoal,
}) => {
  const [prefs, setPrefs] = useState<TimerPrefs>(() => loadTimerPrefs());
  const [selectedHabitId, setSelectedHabitId] = useState<string>(habits[0]?.id || '');
  const [completedIntervals, setCompletedIntervals] = useState<number>(0);
  const [phaseKind, setPhaseKind] = useState<'focus' | 'short-break' | 'long-break'>('focus');
  const [mobilePanel, setMobilePanel] = useState<'progress' | 'settings'>('progress');
  const [showInfoTip, setShowInfoTip] = useState(false);
  const [aodFullscreen, setAodFullscreen] = useState(false);

  const [audioMode, setAudioMode] = useState<'preset' | 'mixer'>('preset');
  const [soundscape, setSoundscape] = useState<SoundscapeId>('off');
  const [mixLevels, setMixLevels] = useState<SoundMixLevels>(() => ({ ...DEFAULT_SOUND_MIX }));
  const [volume, setVolume] = useState<number>(0.38);

  const mixerHasActiveLayer = (Object.values(mixLevels) as number[]).some((v) => v > 0.01);
  const isAudioActive = audioMode === 'mixer' ? mixerHasActiveLayer : soundscape !== 'off';

  useEffect(() => {
    try {
      localStorage.setItem(TIMER_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage failure
    }
  }, [prefs]);

  useEffect(() => {
    if (!selectedHabitId && habits.length > 0) {
      setSelectedHabitId(habits[0].id);
    }
  }, [habits, selectedHabitId]);

  // Sync audio playback while timer is running
  useEffect(() => {
    if (!session || !session.running) {
      ambientSoundEngine.stop();
      return;
    }
    if (audioMode === 'mixer') {
      if (isPro && mixerHasActiveLayer) {
        ambientSoundEngine.playMix(mixLevels, volume);
      } else {
        ambientSoundEngine.stop();
      }
      return;
    }
    if (soundscape === 'off') {
      ambientSoundEngine.stop();
    } else {
      ambientSoundEngine.play(soundscape, volume);
    }
  }, [session?.running, session, audioMode, isPro, mixerHasActiveLayer, mixLevels, soundscape, volume]);

  // Request Screen Wake Lock when Always-On Display is enabled and session is running (or AOD overlay open)
  useEffect(() => {
    const shouldKeepAwake = aodFullscreen || (prefs.aodEnabled && Boolean(session?.running));
    if (!shouldKeepAwake || typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      return;
    }
    let sentinel: { release: () => Promise<void> } | null = null;
    let active = true;
    const wakeLockApi = navigator.wakeLock as {
      request: (type: 'screen') => Promise<{ release: () => Promise<void> }>;
    };
    wakeLockApi
      .request('screen')
      .then((s) => {
        if (active) sentinel = s;
        else void s.release();
      })
      .catch(() => {
        // ignore if disallowed by iframe/browser policy
      });

    return () => {
      active = false;
      if (sentinel) void sentinel.release().catch(() => {});
    };
  }, [aodFullscreen, prefs.aodEnabled, session?.running]);

  const chosenHabit = useMemo(
    () => habits.find((h) => h.id === selectedHabitId) || null,
    [habits, selectedHabitId]
  );

  const activeHabit = session?.habitId
    ? habits.find((h) => h.id === session.habitId) || chosenHabit
    : chosenHabit;

  const isBreakMode = session ? session.mode === 'break' : phaseKind !== 'focus';
  const plannedMins =
    phaseKind === 'focus'
      ? prefs.focusMins
      : phaseKind === 'short-break'
      ? prefs.shortBreakMins
      : prefs.longBreakMins;

  const totalSecs = session ? session.durationMinutes * 60 : plannedMins * 60;
  const remSecs = session ? session.remainingSeconds : plannedMins * 60;
  const progress =
    totalSecs > 0 ? Math.max(0, Math.min(1, (totalSecs - remSecs) / totalSecs)) : 0;

  // Open 260-degree horseshoe arc geometry
  const size = 252;
  const stroke = 13;
  const cx = size / 2;
  const cy = size / 2;
  const r = (size - stroke * 2) / 2;
  const startAngleDeg = 140;
  const sweepAngleDeg = 260;

  const polarPoint = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  const describeArc = (startDeg: number, endDeg: number) => {
    const start = polarPoint(startDeg);
    const end = polarPoint(endDeg);
    const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
    return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
  };

  const trackEndDeg = startAngleDeg + sweepAngleDeg;
  const displayProgress = session ? Math.max(0.02, progress) : 0.62;
  const activeEndDeg = startAngleDeg + sweepAngleDeg * displayProgress;
  const knobPoint = polarPoint(activeEndDeg);

  const handlePlayOrPause = () => {
    if (session) {
      onTogglePause();
      return;
    }
    const mode = phaseKind === 'focus' ? 'focus' : 'break';
    onStart(mode === 'focus' ? chosenHabit : null, plannedMins, mode);
  };

  const handleSkipOrAdvance = () => {
    if (session) {
      if (session.mode === 'focus') {
        const nextCount = completedIntervals + 1;
        setCompletedIntervals(nextCount);
        onCompleteNow();
        if (nextCount % prefs.intervals === 0) {
          setPhaseKind('long-break');
        } else {
          setPhaseKind('short-break');
        }
      } else {
        onDismiss();
        setPhaseKind('focus');
      }
      return;
    }

    if (phaseKind === 'focus') {
      const nextCount = (completedIntervals + 1) % (prefs.intervals + 1);
      setCompletedIntervals(nextCount);
      setPhaseKind(nextCount >= prefs.intervals ? 'long-break' : 'short-break');
    } else {
      setPhaseKind('focus');
    }
  };

  const handleStartGoalTimer = (habit: HabitGoal) => {
    setSelectedHabitId(habit.id);
    setPhaseKind('focus');
    onStart(habit, prefs.focusMins, 'focus');
    setMobilePanel('progress');
  };

  const currentIntervalDisplay = Math.min(
    prefs.intervals,
    (completedIntervals % prefs.intervals) + (phaseKind === 'focus' ? 1 : 0) || 1
  );
  const sessionRatio = Math.min(1, completedIntervals / Math.max(1, prefs.intervals));

  const partnerFocusing = Boolean(partner && partner.focusUntilMs && partner.focusUntilMs > nowMs);
  const activeAccent = isBreakMode ? palette.secondary : palette.primary;

  return (
    <div className="space-y-5 pb-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {mobilePanel === 'settings' && (
            <button
              type="button"
              onClick={() => setMobilePanel('progress')}
              aria-label="Back to timer"
              className="xl:hidden flex h-10 w-10 items-center justify-center rounded-full bg-[#FAFBF9] dark:bg-[#171E1B] text-slate-700 dark:text-slate-200 shadow-xs shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-[26px] sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white font-display truncate">
              {mobilePanel === 'settings' ? 'Timer Settings' : 'Timer'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-num truncate">
              {todayFocusMinutes}m focused today · {prefs.focusMins}m / {prefs.shortBreakMins}m intervals
              {partnerFocusing && partner ? ` · ${partner.displayName} focusing live` : ''}
            </p>
          </div>
        </div>

        {/* Mobile Panel Switcher (Timer | Settings) */}
        <div className="xl:hidden flex items-center gap-1 p-1 rounded-xl bg-[#FAFBF9] dark:bg-[#171E1B] border border-slate-200/70 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => setMobilePanel('progress')}
            className={`h-8 px-3 rounded-lg text-xs font-bold transition-colors ${
              mobilePanel === 'progress'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Timer
          </button>
          <button
            type="button"
            onClick={() => setMobilePanel('settings')}
            className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors ${
              mobilePanel === 'settings'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Settings</span>
          </button>
        </div>
      </div>

      {/* Main Split: Focus Progress (Left) + Timer Settings (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Focus Progress Card */}
        <div
          className={`xl:col-span-7 min-w-0 w-full space-y-4 ${
            mobilePanel === 'settings' ? 'hidden xl:block' : 'block'
          }`}
        >
          {/* Active Task Bar */}
          <div className="rounded-[22px] bg-[#FAFBF9] dark:bg-[#171E1B] px-4 py-3.5 shadow-[0_2px_16px_rgba(15,23,42,0.035)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
                style={{ backgroundColor: palette.softPrimary, color: palette.primary }}
              >
                {activeHabit ? (
                  <HabitIconBadge icon={activeHabit.icon} className="w-4 h-4" />
                ) : (
                  <Timer className="w-4 h-4" />
                )}
              </span>

              <div className="min-w-0 flex-1">
                {habits.length > 0 && !session ? (
                  <select
                    value={selectedHabitId}
                    onChange={(e) => setSelectedHabitId(e.target.value)}
                    aria-label="Select goal for timer"
                    className="w-full bg-transparent text-sm font-bold text-slate-900 dark:text-white focus:outline-none truncate cursor-pointer"
                  >
                    <option value="" className="dark:bg-slate-900">
                      General Deep Work Block
                    </option>
                    {habits.map((h) => (
                      <option key={h.id} value={h.id} className="dark:bg-slate-900">
                        {h.title}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {session?.habitTitle || activeHabit?.title || 'Deep Work Block'}
                  </div>
                )}
                <div className="text-[11px] text-slate-400 dark:text-slate-500 font-num truncate">
                  {activeHabit
                    ? `${formatHabitValue(Number(todayEntries[activeHabit.id] || 0), activeHabit.unit)} / ${formatHabitValue(activeHabit.target, activeHabit.unit)} today`
                    : `${todayFocusMinutes}m logged today`}
                </div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-xs font-extrabold text-slate-900 dark:text-white font-num">
                {currentIntervalDisplay}/{prefs.intervals}
              </div>
              <div className="text-[11px] text-slate-400 font-num">{plannedMins} minutes</div>
            </div>
          </div>

          {/* Focus Progress Horseshoe Card */}
          <div className="rounded-[30px] bg-gradient-to-b from-[#FAFBF9] via-[#FAFBF9] to-[#F3F6F4] dark:from-[#171E1B] dark:via-[#171E1B] dark:to-[#131916] p-5 sm:p-7 shadow-[0_6px_28px_rgba(15,23,42,0.045)] relative overflow-hidden">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white font-display">
                Focus Progress
              </h2>

              <div className="flex items-center gap-1.5">
                {prefs.aodEnabled && (
                  <button
                    type="button"
                    onClick={() => setAodFullscreen(true)}
                    className="h-8 px-2.5 rounded-full bg-[#EEF2EF] dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
                  >
                    <Monitor className="w-3 h-3" />
                    <span>AOD</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowInfoTip((v) => !v)}
                  aria-label="How Timer works"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
                >
                  <Info className="w-4 h-4" />
                </button>
              </div>
            </div>

            {showInfoTip && (
              <div className="mt-3 rounded-2xl bg-[#EEF2EF] dark:bg-slate-900 p-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Work in focused {prefs.focusMins}-minute sprints followed by {prefs.shortBreakMins}-minute breaks. Complete {prefs.intervals} intervals to earn a {prefs.longBreakMins}-minute long break. Completed minutes automatically log to your selected goal and XP.
              </div>
            )}

            {/* Mode Switcher Chips (Focus / Short Break / Long Break) when idle */}
            {!session && (
              <div className="mt-4 grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#EEF2EF] dark:bg-slate-900 max-w-sm mx-auto">
                {(
                  [
                    { id: 'focus', label: 'Focus' },
                    { id: 'short-break', label: 'Short Break' },
                    { id: 'long-break', label: 'Long Break' },
                  ] as const
                ).map((modeOpt) => (
                  <button
                    key={modeOpt.id}
                    type="button"
                    onClick={() => setPhaseKind(modeOpt.id)}
                    className={`h-8 rounded-xl text-[11px] font-bold transition-colors whitespace-nowrap ${
                      phaseKind === modeOpt.id
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {modeOpt.label}
                  </button>
                ))}
              </div>
            )}

            {/* Open-Arc Horseshoe Gauge */}
            <div
              className="mt-3 flex flex-col items-center cursor-pointer select-none"
              onClick={() => {
                if (prefs.aodEnabled && session?.running) setAodFullscreen(true);
              }}
            >
              <div className="relative w-full max-w-[252px] aspect-[252/230]">
                <svg
                  viewBox={`0 0 ${size} ${size}`}
                  className="w-full h-auto overflow-visible"
                >
                  <defs>
                    <linearGradient id="focusArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor={activeAccent} />
                      <stop offset="100%" stopColor={palette.secondary} />
                    </linearGradient>
                  </defs>
                  <path
                    d={describeArc(startAngleDeg, trackEndDeg)}
                    fill="none"
                    stroke="rgba(148, 163, 184, 0.22)"
                    strokeWidth={stroke}
                    strokeLinecap="round"
                  />
                  <path
                    d={describeArc(startAngleDeg, activeEndDeg)}
                    fill="none"
                    stroke={isBreakMode ? palette.secondary : 'url(#focusArcGrad)'}
                    strokeWidth={stroke}
                    strokeLinecap="round"
                    className="transition-all duration-500"
                  />
                  <circle
                    cx={knobPoint.x}
                    cy={knobPoint.y}
                    r={9}
                    fill={activeAccent}
                    stroke="#FFFFFF"
                    strokeWidth={3}
                    className="transition-all duration-500 shadow-sm"
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center pt-3">
                  <div className="text-[48px] leading-none font-extrabold tracking-tight text-slate-900 dark:text-white font-num">
                    {formatMmSs(remSecs)}
                  </div>
                  <div className="mt-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {!session
                      ? 'Start'
                      : session.running
                      ? session.mode === 'break'
                        ? 'Recovery Break'
                        : 'Focusing'
                      : 'Paused'}
                  </div>
                </div>
              </div>

              {/* Status pill */}
              <div className="mt-1 rounded-full bg-[#EEF2EF] dark:bg-slate-800/90 px-4 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 font-num">
                {session?.running && prefs.dndEnabled
                  ? 'Stay focused · Social Shield locked'
                  : isBreakMode
                  ? `Rest for ${plannedMins} min`
                  : `Stay focused for ${plannedMins} min`}
              </div>

              {/* 3-Button Transport Bar (Reset | Play/Pause | Skip/Next) */}
              <div className="mt-5 inline-flex items-center gap-3 rounded-full bg-white dark:bg-slate-900/90 p-2 shadow-[0_6px_22px_rgba(15,23,42,0.06)] border border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    ambientSoundEngine.stop();
                    onReset();
                  }}
                  aria-label="Reset timer"
                  className="flex h-11 w-11 items-center justify-center rounded-full text-slate-600 dark:text-slate-300 hover:bg-[#EEF2EF] dark:hover:bg-slate-800 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePlayOrPause();
                  }}
                  aria-label={session?.running ? 'Pause timer' : 'Start timer'}
                  className="flex h-12 w-12 items-center justify-center rounded-full text-white shadow-md active:scale-95 transition-transform"
                  style={{
                    backgroundColor: session?.running ? activeAccent : '#161B19',
                  }}
                >
                  {session?.running ? (
                    <Pause className="w-5 h-5 fill-current" />
                  ) : (
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSkipOrAdvance();
                  }}
                  aria-label={session?.mode === 'focus' ? 'Complete and move to break' : 'Next interval'}
                  className="flex h-11 w-11 items-center justify-center rounded-full text-slate-600 dark:text-slate-300 hover:bg-[#EEF2EF] dark:hover:bg-slate-800 transition-colors"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Timer Settings & Soundscape Column */}
        <div
          className={`xl:col-span-5 min-w-0 w-full space-y-3.5 ${
            mobilePanel === 'progress' ? 'hidden xl:block' : 'block'
          }`}
        >
          {/* 3 Big Duration Tiles (Focus | Short Break | Long Break) */}
          <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 shadow-[0_2px_16px_rgba(15,23,42,0.035)] overflow-hidden">
            <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
              {(
                [
                  { key: 'focusMins', label: 'Focus', min: 5, max: 90, step: 5 },
                  { key: 'shortBreakMins', label: 'Short Break', min: 1, max: 30, step: 1 },
                  { key: 'longBreakMins', label: 'Long Break', min: 5, max: 45, step: 5 },
                ] as const
              ).map((item) => {
                const val = prefs[item.key];
                return (
                  <div
                    key={item.key}
                    className="rounded-2xl bg-[#EEF2EF] dark:bg-slate-900/90 p-2.5 sm:p-3 text-center space-y-2 min-w-0"
                  >
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                      {item.label}
                    </div>
                    <div className="text-2xl sm:text-[28px] font-extrabold text-slate-900 dark:text-white font-num leading-none">
                      {val}
                    </div>
                    <div className="flex items-center justify-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setPrefs((p) => ({
                            ...p,
                            [item.key]: Math.max(item.min, p[item.key] - item.step),
                          }))
                        }
                        aria-label={`Decrease ${item.label}`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 shadow-2xs"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPrefs((p) => ({
                            ...p,
                            [item.key]: Math.min(item.max, p[item.key] + item.step),
                          }))
                        }
                        aria-label={`Increase ${item.label}`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 shadow-2xs"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Session Length Card with Striped Progress Bar */}
          <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 shadow-[0_2px_16px_rgba(15,23,42,0.035)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EEF2EF] dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                  <Clock className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Session length
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-num">
                    Focus intervals per session: {prefs.intervals}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setPrefs((p) => ({ ...p, intervals: Math.max(2, p.intervals - 1) }))
                  }
                  aria-label="Decrease session intervals"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF2EF] dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPrefs((p) => ({ ...p, intervals: Math.min(8, p.intervals + 1) }))
                  }
                  aria-label="Increase session intervals"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF2EF] dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div
              className="h-5 w-full rounded-full overflow-hidden relative"
              style={{
                backgroundColor: '#133C2B',
                backgroundImage:
                  'repeating-linear-gradient(-55deg, rgba(25, 196, 99, 0.35), rgba(25, 196, 99, 0.35) 5px, transparent 5px, transparent 10px)',
              }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(28, Math.round(Math.max(0.5, sessionRatio) * 100))}%`,
                  background: `linear-gradient(90deg, ${palette.primary}, #F59E0B)`,
                }}
              />
            </div>
          </div>

          {/* Do Not Disturb Toggle Card */}
          <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 shadow-[0_2px_16px_rgba(15,23,42,0.035)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EEF2EF] dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                <BellOff className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Do not disturb
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Lock social media &amp; silence alerts while timer runs
                </div>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={prefs.dndEnabled}
              aria-label="Toggle Do Not Disturb"
              onClick={() => setPrefs((p) => ({ ...p, dndEnabled: !p.dndEnabled }))}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                prefs.dndEnabled ? 'bg-slate-900 dark:bg-white' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                  prefs.dndEnabled
                    ? 'translate-x-6 bg-white dark:bg-slate-900'
                    : 'translate-x-1 bg-white'
                }`}
                style={prefs.dndEnabled ? { backgroundColor: palette.primary } : undefined}
              />
            </button>
          </div>

          {/* Always On Display (AOD) Toggle Card */}
          <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 shadow-[0_2px_16px_rgba(15,23,42,0.035)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EEF2EF] dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                <Monitor className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Always on display
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tap timer while running to enter clean AOD clock mode
                </div>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={prefs.aodEnabled}
              aria-label="Toggle Always On Display"
              onClick={() => setPrefs((p) => ({ ...p, aodEnabled: !p.aodEnabled }))}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                prefs.aodEnabled ? 'bg-slate-900 dark:bg-white' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                  prefs.aodEnabled
                    ? 'translate-x-6 bg-white dark:bg-slate-900'
                    : 'translate-x-1 bg-white'
                }`}
                style={prefs.aodEnabled ? { backgroundColor: palette.primary } : undefined}
              />
            </button>
          </div>

          {/* Ambient Soundscapes & Mixer */}
          <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 shadow-[0_2px_16px_rgba(15,23,42,0.035)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                {!isAudioActive ? (
                  <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" style={{ color: palette.primary }} />
                )}
                <span>Focus Audio</span>
              </div>

              {isAudioActive && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="range"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    aria-label="Timer audio volume"
                    className="w-16 accent-emerald-500 cursor-pointer"
                  />
                  <span className="text-[11px] font-bold text-slate-500 font-num w-8 text-right">
                    {Math.round(volume * 100)}%
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EEF2EF] dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setAudioMode('preset')}
                className={`h-7 rounded-lg text-[11px] font-bold transition-colors ${
                  audioMode === 'preset'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Presets
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isPro) {
                    onRequirePro('studio-audio');
                    return;
                  }
                  setAudioMode('mixer');
                }}
                className={`h-7 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                  audioMode === 'mixer'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <span>Custom Mixer</span>
                {!isPro && <Lock className="w-3 h-3 text-amber-500" />}
              </button>
            </div>

            {audioMode === 'preset' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {SOUNDSCAPE_OPTIONS.map((opt) => {
                  const selected = soundscape === opt.id;
                  const locked = isSoundscapeProOnly(opt.id) && !isPro;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        if (locked) {
                          onRequirePro('studio-audio');
                          return;
                        }
                        setSoundscape(opt.id);
                      }}
                      className={`rounded-xl px-2.5 py-2 text-left transition-colors ${
                        selected
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                          : 'bg-[#EEF2EF] dark:bg-slate-900/70 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold truncate">{opt.label}</span>
                        {locked && <Lock className="w-3 h-3 text-amber-500 shrink-0" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                {MIXER_CHANNELS.map((ch) => (
                  <div key={ch.id} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        {ch.label}
                      </span>
                      <span className="font-num text-slate-400">
                        {Math.round((mixLevels[ch.id] || 0) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={mixLevels[ch.id] || 0}
                      onChange={(e) =>
                        setMixLevels((prev) => ({
                          ...prev,
                          [ch.id as MixerChannelId]: Number(e.target.value),
                        }))
                      }
                      aria-label={`${ch.label} volume`}
                      className="w-full accent-emerald-500 cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* All Goal Countdown & Deadline Timers */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white font-display">
            All Goal Countdown Timers
          </h2>
          <span className="text-xs text-slate-400 font-num">{habits.length} active</span>
        </div>

        {habits.length === 0 ? (
          <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-6 text-center shadow-[0_2px_14px_rgba(15,23,42,0.03)]">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create a goal with a countdown deadline to track sprint timers and launch 1-tap focus sessions here.
            </p>
            <button
              type="button"
              onClick={onCreateGoal}
              className="mt-3 h-10 px-4 rounded-full text-xs font-bold text-white inline-flex items-center gap-1.5"
              style={{ backgroundColor: palette.primary }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Goal Timer</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {habits.map((h) => {
              const myVal = Number(todayEntries[h.id] || 0);
              const done = myVal >= h.target;
              const timer = getGoalTimerStatus(h, nowMs, todayKey, done);
              const runningThisGoal = session?.habitId === h.id && session.running;

              return (
                <div
                  key={h.id}
                  className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 shadow-[0_2px_14px_rgba(15,23,42,0.03)] space-y-3"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                        style={{ backgroundColor: palette.softPrimary, color: palette.primary }}
                      >
                        <HabitIconBadge icon={h.icon} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {h.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-num truncate">
                          Day {timer.dayNumber}/{timer.totalDays} · {timer.goalRemainingText}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleStartGoalTimer(h)}
                      className="h-8 px-2.5 rounded-xl text-[11px] font-bold text-white inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                      style={{ backgroundColor: runningThisGoal ? palette.secondary : palette.primary }}
                    >
                      {done ? <Check className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
                      <span>{runningThisGoal ? 'Active' : 'Focus'}</span>
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-[#E9EEEC] dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${timer.sprintPercent}%`,
                          backgroundColor:
                            timer.urgency === 'overdue'
                              ? '#F43F5E'
                              : timer.urgency === 'completed'
                              ? palette.primary
                              : palette.secondary,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-num">
                      <span>{timer.todayDeadlineText}</span>
                      <span>
                        {formatHabitValue(myVal, h.unit)} / {formatHabitValue(h.target, h.unit)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Always-On Display (AOD) Fullscreen Overlay */}
      {aodFullscreen && (
        <button
          type="button"
          onClick={() => setAodFullscreen(false)}
          className="fixed inset-0 z-50 bg-[#070A09] text-white flex flex-col items-center justify-center p-6 text-center cursor-pointer"
        >
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
            Always On Display · Tap anywhere to exit
          </div>
          <div className="mt-6 text-[72px] sm:text-[96px] font-extrabold tracking-tight font-num leading-none">
            {formatMmSs(remSecs)}
          </div>
          <div className="mt-3 text-base font-semibold text-slate-300">
            {session?.habitTitle || activeHabit?.title || 'Deep Work Block'}
          </div>
          <div className="mt-6 h-1.5 w-48 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.round(progress * 100)}%`,
                backgroundColor: activeAccent,
              }}
            />
          </div>
        </button>
      )}
    </div>
  );
};
