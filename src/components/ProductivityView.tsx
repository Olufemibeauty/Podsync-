import React from 'react';
import {
  CheckSquare,
  ChevronRight,
  Clock,
  Lightbulb,
  Plus,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sunrise,
  Target,
  Timer,
  Workflow,
} from 'lucide-react';
import { DailyLog, RingPalette } from '../types/habit';

interface ProductivityViewProps {
  todayFullLog: DailyLog;
  openBrainDumpCount: number;
  activeHabitsCount: number;
  pendingImportantCount: number;
  isFocusRunning: boolean;
  focusRemainingText: string;
  isPro: boolean;
  palette: RingPalette;
  onOpenAiCoach: () => void;
  onOpenStudio: () => void;
  onOpenBrainDump: () => void;
  onOpenFocusTimer: () => void;
  onOpenTimerView: () => void;
  onOpenQuickCheckIn: () => void;
  onOpenMotivation: () => void;
  onOpenCreateGoal: () => void;
  onOpenShield: () => void;
  onOpenAndroidStudio: () => void;
  onOpenProUpgrade: () => void;
}

export const ProductivityView: React.FC<ProductivityViewProps> = ({
  todayFullLog,
  openBrainDumpCount,
  activeHabitsCount,
  pendingImportantCount,
  isFocusRunning,
  focusRemainingText,
  isPro,
  palette,
  onOpenAiCoach,
  onOpenStudio,
  onOpenBrainDump,
  onOpenFocusTimer,
  onOpenTimerView,
  onOpenQuickCheckIn,
  onOpenMotivation,
  onOpenCreateGoal,
  onOpenShield,
  onOpenAndroidStudio,
  onOpenProUpgrade,
}) => {
  const focusMinutesToday = todayFullLog.focusMinutes || 0;
  const urgesResistedToday = todayFullLog.urgeResistedCount || 0;

  const tools = [
    {
      id: 'ai-coach',
      title: 'Productivity Coach',
      subtitle: 'Triage your backlog, break blocks into habits & get smart next steps',
      icon: Sparkles,
      accent: palette.primary,
      softBg: palette.softPrimary,
      onClick: onOpenAiCoach,
    },
    {
      id: 'brain-dump',
      title: 'Brain Dump Inbox',
      subtitle: `${openBrainDumpCount} open capture${openBrainDumpCount === 1 ? '' : 's'} waiting to convert or clear`,
      icon: Lightbulb,
      accent: '#F59E0B',
      softBg: 'rgba(245, 158, 11, 0.14)',
      onClick: onOpenBrainDump,
    },
    {
      id: 'deep-focus',
      title: isFocusRunning ? `Focus Active · ${focusRemainingText}` : 'Deep Focus Session',
      subtitle: 'Launch a distraction-shielded Pomodoro block with ambient soundscapes',
      icon: Clock,
      accent: palette.secondary,
      softBg: palette.softSecondary,
      onClick: onOpenFocusTimer,
    },
    {
      id: 'focus-studio',
      title: 'Focus Studio',
      subtitle: 'Orchestrate goals, notes, timers & wins on an agentic workflow canvas',
      icon: Workflow,
      accent: palette.primary,
      softBg: palette.softPrimary,
      onClick: onOpenStudio,
    },
    {
      id: 'all-timers',
      title: 'Focus Timers',
      subtitle: 'Inspect goal deadlines, Pomodoro settings & ambient sound mix levels',
      icon: Timer,
      accent: palette.secondary,
      softBg: palette.softSecondary,
      onClick: onOpenTimerView,
    },
    {
      id: 'quick-checkin',
      title: 'Quick Check-In & Journal',
      subtitle: `Log habit progress, energy blockers & daily reflections (${todayFullLog.percent || 0}% today)`,
      icon: CheckSquare,
      accent: '#10B981',
      softBg: 'rgba(16, 185, 129, 0.14)',
      onClick: onOpenQuickCheckIn,
    },
    {
      id: 'focus-shield',
      title: 'Distraction Shield',
      subtitle: `${pendingImportantCount} priority goal${pendingImportantCount === 1 ? '' : 's'} protecting your lock window`,
      icon: ShieldCheck,
      accent: '#F43F5E',
      softBg: 'rgba(244, 63, 94, 0.13)',
      onClick: onOpenShield,
    },
    {
      id: 'motivation',
      title: 'Daily Motivation Deck',
      subtitle: 'Open your curated morning focus prompt & intention card',
      icon: Sunrise,
      accent: '#8B5CF6',
      softBg: 'rgba(139, 92, 246, 0.13)',
      onClick: onOpenMotivation,
    },
    {
      id: 'android-studio',
      title: 'Android & TWA Studio',
      subtitle: 'Package and run PodSync smoothly on Android phones & home screens',
      icon: Smartphone,
      accent: palette.secondary,
      softBg: palette.softSecondary,
      onClick: onOpenAndroidStudio,
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-5 min-w-0">
      {/* Header & Metrics */}
      <section className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 sm:p-5 shadow-[0_2px_14px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Command Center
            </div>
            <h2 className="mt-0.5 text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Productivity Suite
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-num">
              {activeHabitsCount} active goals · {focusMinutesToday}m deep work today
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenCreateGoal}
            className="h-10 px-3.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            style={{ backgroundColor: palette.primary }}
          >
            <Plus className="w-4 h-4" />
            <span>New Goal</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-2xl bg-[#EEF2EF]/80 dark:bg-slate-900/70 p-3 min-w-0">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
              Focus Today
            </div>
            <div className="mt-1 text-lg sm:text-xl font-bold text-slate-900 dark:text-white font-num">
              {focusMinutesToday}m
            </div>
          </div>
          <div className="rounded-2xl bg-[#EEF2EF]/80 dark:bg-slate-900/70 p-3 min-w-0">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
              Urges Resisted
            </div>
            <div className="mt-1 text-lg sm:text-xl font-bold text-slate-900 dark:text-white font-num">
              {urgesResistedToday}
            </div>
          </div>
          <div className="rounded-2xl bg-[#EEF2EF]/80 dark:bg-slate-900/70 p-3 min-w-0">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
              Brain Dump
            </div>
            <div className="mt-1 text-lg sm:text-xl font-bold text-slate-900 dark:text-white font-num">
              {openBrainDumpCount}
            </div>
          </div>
        </div>
      </section>

      {/* Productivity Tools Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {tools.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={tool.onClick}
              className="rounded-[22px] bg-[#FAFBF9] dark:bg-[#171E1B] hover:bg-white dark:hover:bg-[#1C2622] p-4 flex items-center justify-between gap-3 text-left shadow-[0_2px_12px_rgba(15,23,42,0.03)] transition-colors min-w-0"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                  style={{ backgroundColor: tool.softBg, color: tool.accent }}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {tool.title}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {tool.subtitle}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          );
        })}
      </section>

      {!isPro && (
        <section className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-[0_2px_14px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
              style={{ backgroundColor: palette.softPrimary, color: palette.primary }}
            >
              <Target className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Unlock Unlimited Goals &amp; Deep Focus Pro
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Try all Pro tools, strict focus schedules, and 84-day heatmaps free for 4 days.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenProUpgrade}
            className="h-10 px-4 rounded-xl text-xs font-bold text-white whitespace-nowrap shrink-0"
            style={{ backgroundColor: palette.primary }}
          >
            Start 4-Day Free Trial
          </button>
        </section>
      )}
    </div>
  );
};
