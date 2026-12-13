import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronRight,
  Crown,
  Flame,
  Moon,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Trophy,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import { computeLevelFromXp } from '../lib/gamification';
import { AppView, RingPalette, UserProfile } from '../types/habit';

interface MobileNavDrawerProps {
  open: boolean;
  activeView: AppView;
  profile: UserProfile;
  palette: RingPalette;
  darkMode: boolean;
  isPro: boolean;
  lockedAppsCount: number;
  openBrainDumpCount: number;
  todayFocusMinutes: number;
  onClose: () => void;
  onNavigate: (view: AppView) => void;
  onToggleDarkMode: () => void;
  onOpenUpgrade: () => void;
}

export const MobileNavDrawer: React.FC<MobileNavDrawerProps> = ({
  open,
  activeView,
  profile,
  palette,
  darkMode,
  isPro,
  lockedAppsCount,
  openBrainDumpCount,
  todayFocusMinutes,
  onClose,
  onNavigate,
  onToggleDarkMode,
  onOpenUpgrade,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const levelInfo = computeLevelFromXp(profile.xp);

  const primaryNavItems: {
    id: AppView;
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    accentBg: string;
    accentColor: string;
  }[] = [
    {
      id: 'focus',
      label: 'Shield',
      subtitle:
        lockedAppsCount > 0
          ? `${lockedAppsCount} site${lockedAppsCount === 1 ? '' : 's'} gated`
          : 'Focus lock & blocker',
      icon: Shield,
      accentBg: palette.softPrimary,
      accentColor: palette.primary,
    },
    {
      id: 'community',
      label: 'Community',
      subtitle: 'Public threads, tips & chat',
      icon: Users,
      accentBg: palette.softSecondary,
      accentColor: palette.secondary,
    },
    {
      id: 'leaderboard',
      label: 'Leaderboard',
      subtitle: `${profile.xp} XP · Habit standings`,
      icon: Trophy,
      accentBg: 'rgba(245, 158, 11, 0.14)',
      accentColor: '#D97706',
    },
    {
      id: 'studio',
      label: 'Focus Studio',
      subtitle: 'Agentic workflow canvas',
      icon: Workflow,
      accentBg: palette.softSecondary,
      accentColor: palette.secondary,
    },
    {
      id: 'productivity',
      label: 'Productivity',
      subtitle: `${todayFocusMinutes}m focus · ${openBrainDumpCount} inbox`,
      icon: Sparkles,
      accentBg: palette.softPrimary,
      accentColor: palette.primary,
    },
  ];

  const handleSelect = (view: AppView) => {
    onNavigate(view);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Sidebar navigation"
        >
          {/* Dimmed Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
          />

          {/* Full-Height Slide-In Sidebar */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'tween', ease: [0.22, 1, 0.36, 1], duration: 0.26 }}
            className="absolute inset-y-0 right-0 w-[85vw] max-w-[332px] h-[100dvh] bg-[#FAFBF9] dark:bg-[#121815] border-l border-slate-200/80 dark:border-slate-800/90 shadow-[-16px_0_44px_rgba(15,23,42,0.22)] flex flex-col justify-between overflow-hidden"
          >
            {/* Top Bar + Scrollable Navigation Body */}
            <div className="flex-1 min-h-0 flex flex-col overflow-y-auto pt-[max(1rem,env(safe-area-inset-top))]">
              {/* Sidebar Brand Header */}
              <div className="px-5 pb-4 flex items-center justify-between gap-3 border-b border-slate-200/60 dark:border-slate-800/80">
                <div className="flex items-center gap-2.5 min-w-0">
                  <svg
                    width="32"
                    height="32"
                    viewBox="0 0 28 28"
                    fill="none"
                    aria-label="PodSync"
                    className="h-8 w-8 rounded-full shadow-xs shrink-0"
                  >
                    <circle cx="14" cy="14" r="14" fill="#19C463" />
                    <circle cx="10.2" cy="11.5" r="1.35" fill="rgba(7, 68, 33, 0.55)" />
                    <circle cx="17.8" cy="11.5" r="1.35" fill="rgba(7, 68, 33, 0.55)" />
                    <path
                      d="M9.6 16.2C10.8 18.2 12.3 19.1 14 19.1C15.7 19.1 17.2 18.2 18.4 16.2"
                      stroke="rgba(7, 68, 33, 0.55)"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="min-w-0">
                    <div className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white font-display leading-none">
                      PodSync
                    </div>
                    <div className="mt-0.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                      Navigation
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close sidebar"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2EF] dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Compact Profile & Progress Summary */}
              <div className="px-5 pt-4">
                <div className="rounded-2xl bg-[#EEF2EF]/85 dark:bg-[#18211D] border border-slate-200/50 dark:border-slate-800/80 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white shadow-2xs font-display"
                        style={{
                          background: `linear-gradient(135deg, ${palette.primary}, ${palette.secondary})`,
                        }}
                      >
                        {(profile.displayName || 'P').charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-white truncate font-display">
                          {profile.displayName}
                        </div>
                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 font-num truncate">
                          Lv.{levelInfo.level} {levelInfo.title} · {profile.xp} XP
                        </div>
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-1 text-xs font-extrabold text-orange-600 dark:text-orange-400 font-num shrink-0">
                      <Flame className="w-3.5 h-3.5 fill-current" />
                      <span>{profile.currentStreak}d</span>
                    </div>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-white dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(6, levelInfo.progressPercent)}%`,
                        backgroundColor: palette.primary,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Primary Workspace Section */}
              <div className="px-4 pt-5 space-y-1.5">
                <div className="px-2 pb-1 text-[10.5px] font-bold tracking-[0.14em] uppercase text-slate-400 dark:text-slate-500">
                  Workspace
                </div>

                {primaryNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      className={`relative w-full flex items-center justify-between gap-3 px-3 py-2.5 min-h-[54px] rounded-2xl text-left transition-colors ${
                        isActive
                          ? 'bg-[#EEF2EF] dark:bg-[#1B2520]'
                          : 'hover:bg-[#EEF2EF]/60 dark:hover:bg-slate-800/40 active:bg-[#EEF2EF] dark:active:bg-slate-800/70'
                      }`}
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full"
                          style={{ backgroundColor: palette.primary }}
                        />
                      )}

                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors"
                          style={{
                            backgroundColor: isActive ? palette.primary : item.accentBg,
                            color: isActive ? '#FFFFFF' : item.accentColor,
                          }}
                        >
                          <Icon className="w-[17px] h-[17px]" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-bold text-slate-900 dark:text-white font-display truncate">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-num">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>

                      <ChevronRight
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? '' : 'text-slate-300 dark:text-slate-600'
                        }`}
                        style={isActive ? { color: palette.primary } : undefined}
                      />
                    </button>
                  );
                })}
              </div>

              {/* System & Preferences Section */}
              <div className="px-4 pt-5 pb-4 space-y-1.5">
                <div className="px-2 pb-1 text-[10.5px] font-bold tracking-[0.14em] uppercase text-slate-400 dark:text-slate-500">
                  Preferences
                </div>

                <button
                  type="button"
                  onClick={() => handleSelect('settings')}
                  className={`relative w-full flex items-center justify-between gap-3 px-3 py-2.5 min-h-[54px] rounded-2xl text-left transition-colors ${
                    activeView === 'settings'
                      ? 'bg-[#EEF2EF] dark:bg-[#1B2520]'
                      : 'hover:bg-[#EEF2EF]/60 dark:hover:bg-slate-800/40 active:bg-[#EEF2EF] dark:active:bg-slate-800/70'
                  }`}
                >
                  {activeView === 'settings' && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full"
                      style={{ backgroundColor: palette.primary }}
                    />
                  )}
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor:
                          activeView === 'settings'
                            ? palette.primary
                            : 'rgba(100, 116, 139, 0.14)',
                        color: activeView === 'settings' ? '#FFFFFF' : '#64748B',
                      }}
                    >
                      <Settings className="w-[17px] h-[17px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold text-slate-900 dark:text-white font-display truncate">
                        Settings
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        Profile, themes &amp; Android setup
                      </div>
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 shrink-0 ${
                      activeView === 'settings' ? '' : 'text-slate-300 dark:text-slate-600'
                    }`}
                    style={activeView === 'settings' ? { color: palette.primary } : undefined}
                  />
                </button>

                {/* Inline Appearance Switch */}
                <button
                  type="button"
                  onClick={onToggleDarkMode}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 min-h-[52px] rounded-2xl text-left hover:bg-[#EEF2EF]/60 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-amber-400">
                      {darkMode ? (
                        <Sun className="w-[17px] h-[17px]" />
                      ) : (
                        <Moon className="w-[17px] h-[17px]" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold text-slate-900 dark:text-white font-display truncate">
                        Appearance
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {darkMode ? 'Dark theme active' : 'Light theme active'}
                      </div>
                    </div>
                  </div>

                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0">
                    {darkMode ? 'Light' : 'Dark'}
                  </span>
                </button>
              </div>
            </div>

            {/* Pinned Sidebar Footer */}
            <div className="px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-slate-200/60 dark:border-slate-800/80 bg-[#F4F7F5] dark:bg-[#0F1412]">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenUpgrade();
                }}
                className="w-full rounded-2xl p-3.5 text-left text-white flex items-center justify-between gap-3 shadow-xs hover:opacity-95 active:scale-[0.99] transition-all"
                style={{
                  background: isPro
                    ? '#161B19'
                    : `linear-gradient(135deg, ${palette.primary}, ${palette.secondary})`,
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
                    <Crown className="w-4 h-4 text-white" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold font-display truncate">
                      {isPro ? 'PodSync Pro Active' : 'Start 4-Day Free Pro'}
                    </div>
                    <div className="text-[10.5px] text-white/80 truncate">
                      {isPro ? 'All Pro tools unlocked' : 'Unlimited goals & strict lock'}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0 text-white/80" />
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
