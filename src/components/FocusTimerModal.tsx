import React, { useEffect, useState } from 'react';
import {
  Check,
  Lock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatHabitValue } from '../lib/gamification';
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

interface FocusTimerModalProps {
  open: boolean;
  session: FocusTimerSession | null;
  habits: HabitGoal[];
  defaultHabit: HabitGoal | null;
  todayEntries: Record<string, number>;
  subtaskChecks?: string[];
  todayFocusMinutes: number;
  partner?: PodMemberSummary | null;
  nowMs?: number;
  palette: RingPalette;
  onClose: () => void;
  onStart: (habit: HabitGoal | null, durationMinutes: number, mode: 'focus' | 'break') => void;
  onTogglePause: () => void;
  onReset: () => void;
  onCompleteNow: () => void;
  onDismiss: () => void;
  onToggleSubtask?: (habit: HabitGoal, subtaskIndex: number) => void;
  onNudgeHabit?: (habit: HabitGoal, direction: 1 | -1) => void;
  isPro: boolean;
  onRequirePro: (reason: ProFeatureReason) => void;
}

const PRESET_DURATIONS = [
  { mins: 15, label: '15m Sprint', mode: 'focus' as const },
  { mins: 25, label: '25m Pomodoro', mode: 'focus' as const },
  { mins: 50, label: '50m Deep Work', mode: 'focus' as const },
  { mins: 5, label: '5m Break', mode: 'break' as const },
];

export function formatMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const FocusTimerModal: React.FC<FocusTimerModalProps> = ({
  open,
  session,
  habits,
  defaultHabit,
  todayEntries,
  subtaskChecks = [],
  todayFocusMinutes,
  partner = null,
  nowMs = Date.now(),
  palette,
  onClose,
  onStart,
  onTogglePause,
  onReset,
  onCompleteNow,
  onDismiss,
  onToggleSubtask,
  onNudgeHabit,
  isPro,
  onRequirePro,
}) => {
  const [selectedHabitId, setSelectedHabitId] = useState<string>(defaultHabit?.id || '');
  const [selectedPresetIdx, setSelectedPresetIdx] = useState<number>(1);
  const [soundscape, setSoundscape] = useState<SoundscapeId>('off');
  const [audioMode, setAudioMode] = useState<'preset' | 'mixer'>('preset');
  const [mixLevels, setMixLevels] = useState<SoundMixLevels>(() => ({ ...DEFAULT_SOUND_MIX }));
  const [volume, setVolume] = useState<number>(0.38);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const mixerHasActiveLayer = (Object.values(mixLevels) as number[]).some((v) => v > 0.01);
  const isAudioActive = audioMode === 'mixer' ? mixerHasActiveLayer : soundscape !== 'off';

  useEffect(() => {
    if (open && !session) {
      setSelectedHabitId(defaultHabit?.id || habits[0]?.id || '');
    }
  }, [open, session, defaultHabit, habits]);

  // Sync Web Audio ambient soundscape / multi-channel mixer with session state
  useEffect(() => {
    if (session && !session.running) {
      ambientSoundEngine.stop();
      return;
    }
    if (!session && !open) {
      ambientSoundEngine.stop();
      return;
    }
    if (!open && !isAudioActive) {
      return;
    }
    if (audioMode === 'mixer') {
      if (!isPro) {
        ambientSoundEngine.stop();
        return;
      }
      if (session?.running || open) {
        ambientSoundEngine.playMix(mixLevels, volume);
      }
      return;
    }
    if (soundscape === 'off') {
      ambientSoundEngine.stop();
      return;
    }
    if (session?.running || open) {
      ambientSoundEngine.play(soundscape, volume);
    }
  }, [audioMode, mixLevels, soundscape, session?.running, open, session, isPro, volume, isAudioActive]);

  useEffect(() => {
    ambientSoundEngine.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    return () => {
      ambientSoundEngine.stop();
    };
  }, []);

  if (!open) return null;

  const activePreset = PRESET_DURATIONS[selectedPresetIdx] || PRESET_DURATIONS[1];
  const chosenHabit = habits.find((h) => h.id === selectedHabitId) || null;
  const activeHabit = session?.habitId
    ? habits.find((h) => h.id === session.habitId) || null
    : chosenHabit;

  const isBreakMode = session ? session.mode === 'break' : activePreset.mode === 'break';
  const totalSecs = session ? session.durationMinutes * 60 : activePreset.mins * 60;
  const remSecs = session ? session.remainingSeconds : activePreset.mins * 60;
  const progress = totalSecs > 0 ? Math.max(0, Math.min(1, (totalSecs - remSecs) / totalSecs)) : 0;

  const size = isFullscreen ? 248 : 208;
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const partnerFocusing = Boolean(partner && partner.focusUntilMs && partner.focusUntilMs > nowMs);
  const partnerMinsLeft = partnerFocusing && partner?.focusUntilMs
    ? Math.max(1, Math.ceil((partner.focusUntilMs - nowMs) / 60000))
    : 0;

  const checkedSet = new Set(subtaskChecks);
  const activeSubtasks = activeHabit?.subtasks || [];
  const activeVal = activeHabit ? Number(todayEntries[activeHabit.id] || 0) : 0;
  const activeTarget = activeHabit ? activeHabit.target : 0;

  const handleStopAndDismiss = () => {
    ambientSoundEngine.stop();
    setSoundscape('off');
    onDismiss();
  };

  const handleStopAndComplete = () => {
    ambientSoundEngine.stop();
    onCompleteNow();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        className={`w-full transition-all duration-200 bg-[#FAFBF9] dark:bg-[#171E1B] border border-white/80 dark:border-slate-800 shadow-2xl overflow-y-auto ${
          isFullscreen
            ? 'h-full sm:h-auto sm:max-h-[94vh] sm:max-w-3xl sm:rounded-[32px] p-6 sm:p-8'
            : 'max-h-[92vh] sm:max-w-lg rounded-t-[32px] sm:rounded-[32px] p-5 sm:p-6'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mx-auto mb-3" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs"
              style={{
                backgroundColor: isBreakMode ? palette.secondary : palette.primary,
              }}
            >
              <Timer className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white font-display truncate">
                Focus Timer
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-num truncate">
                {todayFocusMinutes}m focused today ·{' '}
                {!isAudioActive ? 'Silent' : audioMode === 'mixer' ? 'Custom Mix' : 'Audio on'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!isPro) {
                  onRequirePro('studio-audio');
                  return;
                }
                setIsFullscreen((v) => !v);
              }}
              aria-label={isFullscreen ? 'Exit expanded timer' : 'Expand focus timer'}
              className="hidden sm:flex h-10 w-10 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Minimize focus timer"
              className="flex h-10 w-10 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live Partner Co-Focus Indicator */}
        {partnerFocusing && partner && (
          <div className="mt-4 rounded-2xl bg-[#EEF2EF] dark:bg-slate-900/80 px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-white"
                style={{ backgroundColor: palette.secondary }}
              >
                <Users className="w-3.5 h-3.5" />
              </span>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                {partner.displayName} is live focusing: {partner.focusLabel || 'Deep Work'}
              </span>
            </div>
            <span
              className="text-[11px] font-bold font-num shrink-0 whitespace-nowrap"
              style={{ color: palette.secondary }}
            >
              {partnerMinsLeft}m left
            </span>
          </div>
        )}

        <div
          className={`mt-5 grid gap-6 items-start ${
            isFullscreen ? 'grid-cols-1 md:grid-cols-12' : 'grid-cols-1'
          }`}
        >
          {/* Left / Center Timer Column */}
          <div className={isFullscreen ? 'md:col-span-6 space-y-5' : 'space-y-5'}>
            <div className="flex flex-col items-center py-1">
              <div
                className="relative flex items-center justify-center"
                style={{ width: size, height: size }}
              >
                <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
                  <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke="rgba(148, 163, 184, 0.2)"
                    strokeWidth={stroke}
                  />
                  <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={isBreakMode ? palette.secondary : palette.primary}
                    strokeWidth={stroke}
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                  <div className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white font-mono-num tabular-nums">
                    {formatMmSs(remSecs)}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
                    {session
                      ? session.habitTitle
                      : chosenHabit
                      ? chosenHabit.title
                      : activePreset.label}
                  </div>
                </div>
              </div>
            </div>

            {/* Timer Controls */}
            {!session ? (
              <div className="space-y-3.5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PRESET_DURATIONS.map((preset, idx) => {
                    const active = selectedPresetIdx === idx;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setSelectedPresetIdx(idx)}
                        className={`h-10 rounded-xl px-2 text-xs font-bold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                            : 'bg-[#EEF2EF] dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {activePreset.mode === 'focus' && habits.length > 0 && (
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                      Auto-log progress to goal
                    </label>
                    <select
                      value={selectedHabitId}
                      onChange={(e) => setSelectedHabitId(e.target.value)}
                      className="w-full h-11 rounded-xl bg-[#EEF2EF] dark:bg-slate-900 px-3.5 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none"
                    >
                      <option value="">General Deep Work (XP &amp; minutes only)</option>
                      {habits.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.title} ({h.target} {h.unit})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onStart(
                      activePreset.mode === 'focus' ? chosenHabit : null,
                      activePreset.mins,
                      activePreset.mode
                    )
                  }
                  className="w-full h-12 rounded-full text-sm font-bold text-white shadow-sm hover:opacity-95 flex items-center justify-center gap-2"
                  style={{
                    backgroundColor: isBreakMode ? palette.secondary : palette.primary,
                  }}
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start {activePreset.label}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      ambientSoundEngine.stop();
                      onReset();
                    }}
                    aria-label="Reset timer"
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EEF2EF] dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={onTogglePause}
                    className="flex-1 h-12 rounded-full text-sm font-bold text-white shadow-sm hover:opacity-95 flex items-center justify-center gap-2"
                    style={{
                      backgroundColor: isBreakMode ? palette.secondary : palette.primary,
                    }}
                  >
                    {session.running ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-current" />
                        <span>Resume</span>
                      </>
                    )}
                  </button>

                  {session.mode === 'focus' && (
                    <button
                      type="button"
                      onClick={handleStopAndComplete}
                      aria-label="Finish and log session"
                      className="flex h-12 px-4 shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold whitespace-nowrap"
                    >
                      <Check className="w-4 h-4" />
                      <span>Log Now</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleStopAndDismiss}
                  className="w-full py-2 text-xs font-semibold text-slate-400 hover:text-rose-500 transition-colors"
                >
                  Discard Session
                </button>
              </div>
            )}
          </div>

          {/* Right / Bottom Ambient Soundscape & Live Goal Milestones */}
          <div className={isFullscreen ? 'md:col-span-6 space-y-4' : 'space-y-4'}>
            {/* Ambient Soundscapes & Custom Mixer */}
            <div className="rounded-2xl bg-[#EEF2EF] dark:bg-slate-900/75 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                  {!isAudioActive ? (
                    <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" style={{ color: palette.primary }} />
                  )}
                  <span>Ambient Soundscape</span>
                </div>

                <div className="flex items-center gap-2">
                  {isAudioActive && (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="range"
                        min={0.05}
                        max={1}
                        step={0.05}
                        value={volume}
                        onChange={(e) => setVolume(Number(e.target.value))}
                        aria-label="Master soundscape volume"
                        className="w-16 accent-emerald-500 cursor-pointer"
                      />
                      <span className="text-[11px] font-bold text-slate-500 font-num w-8 text-right">
                        {Math.round(volume * 100)}%
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Presets vs Pro Custom Mixer Switch */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/80 dark:bg-slate-800/80">
                <button
                  type="button"
                  onClick={() => setAudioMode('preset')}
                  className={`h-7 rounded-lg text-[11px] font-bold transition-colors ${
                    audioMode === 'preset'
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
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
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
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
                            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                            : 'bg-white/90 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-bold truncate">{opt.label}</span>
                          {locked && <Lock className="w-3 h-3 text-amber-500 shrink-0" />}
                        </div>
                        <div
                          className={`text-[10px] truncate ${
                            selected ? 'opacity-75' : 'text-slate-400'
                          }`}
                        >
                          {opt.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2.5 pt-1">
                  {MIXER_CHANNELS.map((ch) => {
                    const lvl = mixLevels[ch.id] || 0;
                    return (
                      <div key={ch.id} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-700 dark:text-slate-200">
                            {ch.label}
                          </span>
                          <span className="font-num text-slate-500 dark:text-slate-400">
                            {Math.round(lvl * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={lvl}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setMixLevels((prev) => ({
                              ...prev,
                              [ch.id as MixerChannelId]: val,
                            }));
                          }}
                          aria-label={`${ch.label} mixer level`}
                          className="w-full accent-emerald-500 cursor-pointer"
                        />
                      </div>
                    );
                  })}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10.5px] text-slate-400">
                      Layer multiple textures simultaneously
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setMixLevels({ rain: 0, brown: 0, lofi: 0, cafe: 0 })
                      }
                      className="text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white"
                    >
                      Mute All
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Live Goal Milestones & Step Control inside Focus Timer */}
            {activeHabit && (
              <div className="rounded-2xl bg-[#EEF2EF] dark:bg-slate-900/75 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {activeHabit.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-num">
                      {formatHabitValue(activeVal, activeHabit.unit)} /{' '}
                      {formatHabitValue(activeTarget, activeHabit.unit)}
                    </div>
                  </div>
                  {onNudgeHabit && (
                    <button
                      type="button"
                      onClick={() => onNudgeHabit(activeHabit, 1)}
                      className="h-9 px-3 rounded-xl bg-white dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-white inline-flex items-center gap-1 hover:bg-slate-50 shrink-0 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        +{activeHabit.step} {activeHabit.unit}
                      </span>
                    </button>
                  )}
                </div>

                {activeSubtasks.length > 0 && (
                  <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 space-y-1.5 max-h-36 overflow-y-auto">
                    {activeSubtasks.map((st, idx) => {
                      const done = checkedSet.has(`${activeHabit.id}:${idx}`);
                      return (
                        <button
                          key={`studio-st-${idx}`}
                          type="button"
                          onClick={() => onToggleSubtask?.(activeHabit, idx)}
                          className="w-full flex items-center gap-2 text-left py-1 text-xs"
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
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
