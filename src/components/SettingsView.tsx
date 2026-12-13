import React, { useState } from 'react';
import {
  Bell,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Download,
  Flag,
  Gem,
  Info,
  Lock,
  LogIn,
  LogOut,
  Moon,
  Palette,
  Plus,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { RING_PALETTES, formatHabitValue } from '../lib/gamification';
import { ProFeatureReason, isPaletteProOnly } from '../lib/proFeatures';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  HabitGoal,
  PodInfo,
  PodMemberSummary,
  RingPalette,
  RingPaletteId,
  UserPrivateInfo,
  UserProfile,
} from '../types/habit';
import { HabitIconBadge } from './HabitIconBadge';

interface SettingsViewProps {
  user: User | null;
  authError: string | null;
  profile: UserProfile;
  privateInfo: UserPrivateInfo;
  habits: HabitGoal[];
  pod: PodInfo | null;
  partner: PodMemberSummary | null;
  palette: RingPalette;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdatePreferences: (updates: {
    displayName?: string;
    ringPalette?: RingPaletteId;
    notificationsEnabled?: boolean;
    reminderTime?: string;
  }) => Promise<void>;
  onOpenGoalEditor: (habit: HabitGoal | null) => void;
  onCreatePod: (name?: string) => Promise<{ ok: boolean; inviteCode?: string; error?: string }>;
  onJoinPod: (code: string) => Promise<{ ok: boolean; error?: string }>;
  onLeavePod: () => Promise<void>;
  onBack?: () => void;
  onOpenOnboarding?: (step: 1 | 2 | 3) => void;
  onOpenPairing?: (step: 'choose' | 'code' | 'enter') => void;
  onOpenFocusLock?: () => void;
  onTestNotification?: () => Promise<void>;
  isPro: boolean;
  onOpenUpgrade: (reason?: ProFeatureReason) => void;
  onOpenAndroidStudio?: () => void;
  onOpenAiCoach?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  authError,
  profile,
  privateInfo,
  habits,
  pod,
  partner,
  palette,
  darkMode,
  onToggleDarkMode,
  onSignIn,
  onSignOut,
  onUpdatePreferences,
  onOpenGoalEditor,
  onCreatePod,
  onJoinPod,
  onLeavePod,
  onBack,
  onOpenOnboarding,
  onOpenPairing,
  onOpenFocusLock,
  onTestNotification,
  isPro,
  onOpenUpgrade,
  onOpenAndroidStudio,
  onOpenAiCoach,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftName, setDraftName] = useState(profile.displayName);
  const [showPodDetails, setShowPodDetails] = useState(false);
  const [showGoalsList, setShowGoalsList] = useState(false);
  const [showAppearance, setShowAppearance] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [promoDismissed, setPromoDismissed] = useState(false);

  const [newPodName, setNewPodName] = useState(`${profile.displayName}'s Pod`);
  const [joinCode, setJoinCode] = useState('');
  const [podFeedback, setPodFeedback] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const initial = (profile.displayName || 'C').charAt(0).toUpperCase();

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdatePreferences({ displayName: draftName });
    setEditingProfile(false);
  };

  const handleCopyInvite = () => {
    if (!pod?.inviteCode) return;
    navigator.clipboard?.writeText(pod.inviteCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-8">
      {/* Top Header */}
      <div className="flex items-center gap-2">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to tracker"
            className="lg:hidden flex h-10 w-10 -ml-2 items-center justify-center rounded-full text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-800/60 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white font-display">
          Settings
        </h1>
      </div>

      {/* Centered Profile Block matching the Reference Screenshot */}
      <div className="flex flex-col items-center text-center pt-2 pb-2">
        <div
          className="flex h-20 w-20 items-center justify-center rounded-full text-3xl font-extrabold text-white shadow-sm font-display"
          style={{ backgroundColor: palette.primary }}
        >
          {initial}
        </div>

        <h2 className="mt-3.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white font-display">
          {profile.displayName}
        </h2>

        <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
          {user ? privateInfo.email : 'Local device mode · Sign in below to sync'}
        </p>

        <button
          type="button"
          onClick={() => {
            setDraftName(profile.displayName);
            setEditingProfile((v) => !v);
          }}
          className="mt-3 inline-flex items-center gap-1 rounded-full bg-[#DCE5DF] dark:bg-slate-800 px-4 py-1.5 text-xs font-bold transition-opacity hover:opacity-90"
          style={{ color: palette.primary }}
        >
          <span>Edit Profile</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        {editingProfile && (
          <form
            onSubmit={handleSaveName}
            className="mt-4 w-full max-w-sm rounded-2xl bg-[#FAFBF9] dark:bg-[#171E1B] p-3 shadow-sm flex items-center gap-2"
          >
            <input
              type="text"
              value={draftName}
              maxLength={40}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="Display name"
              className="flex-1 h-10 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              className="h-10 px-4 rounded-xl text-xs font-bold text-white whitespace-nowrap"
              style={{ backgroundColor: palette.primary }}
            >
              Save
            </button>
          </form>
        )}
      </div>

      {/* Get Premium Promo Card immediately after Edit Profile */}
      {!isPro && !promoDismissed && (
        <div className="rounded-[26px] bg-white dark:bg-[#171E1B] border border-slate-200/70 dark:border-slate-800/80 p-5 shadow-[0_4px_20px_rgba(15,23,42,0.035)] space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FBBF24] text-white shadow-xs">
                <Gem className="w-4 h-4" />
              </span>
              <span className="text-[15px] font-medium text-slate-900 dark:text-white font-display truncate">
                Get Premium
              </span>
            </div>

            <button
              type="button"
              onClick={() => setPromoDismissed(true)}
              aria-label="Dismiss Get Premium offer"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EDEDED] dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[26px] font-extrabold tracking-tight text-slate-950 dark:text-white font-display leading-none tabular-nums">
                60% off
              </div>
              <div className="mt-2.5 flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="h-[1.5px] w-8 bg-slate-900 dark:bg-slate-300 shrink-0"
                />
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                  Try it Now!
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenUpgrade('general')}
              className="inline-flex h-12 items-center justify-center rounded-full bg-slate-950 dark:bg-white px-6 text-sm font-bold text-white dark:text-slate-950 shadow-sm hover:opacity-90 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              Go Premium
            </button>
          </div>
        </div>
      )}

      {/* ANDROID & AI PRODUCTIVITY Section */}
      <section className="space-y-2">
        <h3 className="px-2 text-[11px] font-bold tracking-[0.12em] uppercase text-slate-400 dark:text-slate-500">
          Android &amp; AI Features
        </h3>
        <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] shadow-[0_4px_20px_rgba(15,23,42,0.035)] divide-y divide-slate-200/50 dark:divide-slate-800/80 overflow-hidden">
          {onOpenAndroidStudio && (
            <button
              type="button"
              onClick={onOpenAndroidStudio}
              className="w-full flex items-center justify-between px-5 py-4 min-h-[56px] text-left hover:bg-slate-100/50 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex items-center gap-3.5">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
                  style={{ backgroundColor: palette.primary }}
                >
                  <Smartphone className="w-4 h-4" />
                </span>
                <div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white font-display">
                    Android &amp; TWA Embedding Studio
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Install as Android App, TWA package &amp; Home Screen Widget
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
            </button>
          )}

          {onOpenAiCoach && (
            <button
              type="button"
              onClick={onOpenAiCoach}
              className="w-full flex items-center justify-between px-5 py-4 min-h-[56px] text-left hover:bg-slate-100/50 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-xs">
                  <Bot className="w-4 h-4" />
                </span>
                <div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white font-display">
                    AI Productivity Coach &amp; Insights
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Personalized habit optimization, smart task breakdown &amp; advice
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
            </button>
          )}
        </div>
      </section>

      {/* PODSYNC PRO MEMBERSHIP Section */}
      <section className="space-y-2">
        <h3 className="px-2 text-[11px] font-bold tracking-[0.12em] uppercase text-slate-400 dark:text-slate-500">
          Membership
        </h3>
        <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] shadow-[0_4px_20px_rgba(15,23,42,0.035)] divide-y divide-slate-200/50 dark:divide-slate-800/80 overflow-hidden">
          <div className="p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs"
                style={{
                  background: isPro
                    ? `linear-gradient(135deg, ${palette.primary}, ${palette.secondary})`
                    : '#64748B',
                }}
              >
                <Crown className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-slate-900 dark:text-white font-display">
                  {isPro ? 'PodSync Pro Active' : 'Free Plan'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate font-num">
                  {isPro
                    ? `${
                        privateInfo.billingCycle === 'monthly' ? 'Monthly ($6.99/mo)' : 'Annual ($3.99/mo)'
                      } · Unlimited shield, 84d grid & studio audio`
                    : '3 goals · 3 locked sites · 7-day analytics'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenUpgrade('general')}
              className="h-10 px-4 rounded-full text-xs font-bold text-white whitespace-nowrap shrink-0 hover:opacity-95 transition-opacity"
              style={{
                background: isPro
                  ? '#0F172A'
                  : `linear-gradient(135deg, ${palette.primary}, ${palette.secondary})`,
              }}
            >
              {isPro ? 'Manage Plan' : 'Upgrade to Pro'}
            </button>
          </div>
        </div>
      </section>

      {/* POD Section */}
      <section className="space-y-2">
        <h3 className="px-2 text-[11px] font-bold tracking-[0.12em] uppercase text-slate-400 dark:text-slate-500">
          Pod
        </h3>
        <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] shadow-[0_4px_20px_rgba(15,23,42,0.035)] divide-y divide-slate-200/50 dark:divide-slate-800/80 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 min-h-[56px]">
            <div className="flex items-center gap-3.5">
              <Users className="w-4 h-4 text-slate-400" />
              <span className="text-sm font-medium text-slate-900 dark:text-white">
                Paired with
              </span>
            </div>
            <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              {pod ? (partner ? partner.displayName : 'Waiting for partner') : 'Solo Mode'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowPodDetails((v) => !v)}
            className="w-full flex items-center justify-between px-5 py-4 min-h-[56px] text-left hover:bg-slate-100/50 dark:hover:bg-slate-800/40 transition-colors"
          >
            <div className="flex items-center gap-3.5">
              {pod ? (
                <Info className="w-4 h-4 text-slate-400" />
              ) : (
                <UserPlus className="w-4 h-4 text-slate-400" />
              )}
              <span className="text-sm font-medium text-slate-900 dark:text-white">
                {pod ? 'View Pod Details' : 'Create or Join Pod'}
              </span>
            </div>
            <ChevronRight
              className={`w-4 h-4 text-slate-300 dark:text-slate-600 transition-transform ${
                showPodDetails ? 'rotate-90' : ''
              }`}
            />
          </button>

          {showPodDetails && (
            <div className="p-5 bg-[#EEF2EF]/70 dark:bg-slate-900/50 space-y-4">
              {pod ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Pod Invite Code
                      </div>
                      <div className="text-lg font-extrabold font-num text-slate-900 dark:text-white">
                        {pod.inviteCode}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyInvite}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white dark:bg-slate-800 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs"
                    >
                      {copiedCode ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                    </button>
                  </div>
                  {onOpenPairing && (
                    <button
                      type="button"
                      onClick={() => onOpenPairing('code')}
                      className="mr-4 text-xs font-semibold hover:underline"
                      style={{ color: palette.primary }}
                    >
                      Share Pod Invite Code
                    </button>
                  )}
                  {onOpenOnboarding && (
                    <button
                      type="button"
                      onClick={() => onOpenOnboarding(1)}
                      className="text-xs font-semibold text-slate-500 hover:underline"
                    >
                      Replay Startup UI
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {onOpenPairing && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenPairing('choose')}
                        className="h-10 px-4 rounded-full text-xs font-bold text-white"
                        style={{ backgroundColor: palette.primary }}
                      >
                        Get Pod Code
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenPairing('enter')}
                        className="h-10 px-4 rounded-full bg-white dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-white border border-slate-200/80 dark:border-slate-700"
                      >
                        Enter Invite Code
                      </button>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Create New Pod
                      </label>
                      <div className="flex gap-2 min-w-0">
                        <input
                          type="text"
                          value={newPodName}
                          onChange={(e) => setNewPodName(e.target.value)}
                          className="min-w-0 flex-1 h-10 rounded-xl bg-white dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-white border border-slate-200/70 dark:border-slate-700"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await onCreatePod(newPodName);
                            if (res.ok) {
                              setPodFeedback(`Pod created! Invite code: ${res.inviteCode}`);
                            } else if (res.error) {
                              setPodFeedback(res.error);
                            }
                          }}
                          className="h-10 px-3.5 rounded-xl text-xs font-bold text-white whitespace-nowrap"
                          style={{ backgroundColor: palette.primary }}
                        >
                          Create
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Join by Invite Code
                      </label>
                      <div className="flex gap-2 min-w-0">
                        <input
                          type="text"
                          value={joinCode}
                          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                          placeholder="ZAU8PP"
                          className="min-w-0 flex-1 h-10 rounded-xl bg-white dark:bg-slate-900 px-3 text-xs font-num text-slate-900 dark:text-white border border-slate-200/70 dark:border-slate-700"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await onJoinPod(joinCode);
                            setPodFeedback(res.ok ? 'Joined pod!' : res.error || 'Failed to join');
                          }}
                          className="h-10 px-3.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold whitespace-nowrap"
                        >
                          Join
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {podFeedback && (
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {podFeedback}
                </p>
              )}
            </div>
          )}

          {pod && (
            <button
              type="button"
              onClick={onLeavePod}
              className="w-full flex items-center justify-between px-5 py-4 min-h-[56px] text-left hover:bg-rose-50/50 dark:hover:bg-rose-950/20 transition-colors"
            >
              <div className="flex items-center gap-3.5">
                <LogOut className="w-4 h-4 text-rose-500" />
                <span className="text-sm font-medium text-rose-500">Leave Pod</span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
            </button>
          )}
        </div>
      </section>

      {/* GOALS Section */}
      <section className="space-y-2">
        <h3 className="px-2 text-[11px] font-bold tracking-[0.12em] uppercase text-slate-400 dark:text-slate-500">
          Goals
        </h3>
        <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] shadow-[0_4px_20px_rgba(15,23,42,0.035)] divide-y divide-slate-200/50 dark:divide-slate-800/80 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowGoalsList((v) => !v)}
            className="w-full flex items-center justify-between px-5 py-4 min-h-[56px] text-left hover:bg-slate-100/50 dark:hover:bg-slate-800/40 transition-colors"
          >
            <div className="flex items-center gap-3.5">
              <Flag className="w-4 h-4 text-slate-400" />
              <span className="text-sm font-medium text-slate-900 dark:text-white">
                Edit Goals
              </span>
            </div>
            <ChevronRight
              className={`w-4 h-4 text-slate-300 dark:text-slate-600 transition-transform ${
                showGoalsList ? 'rotate-90' : ''
              }`}
            />
          </button>

          {showGoalsList && (
            <div className="divide-y divide-slate-200/50 dark:divide-slate-800/80 bg-[#EEF2EF]/40 dark:bg-slate-900/30">
              {habits.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onOpenGoalEditor(h)}
                  className="w-full flex items-center justify-between px-5 py-3.5 min-h-[52px] text-left hover:bg-white/60 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: palette.softPrimary,
                        color: palette.primary,
                      }}
                    >
                      <HabitIconBadge icon={h.icon} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {h.title}
                      </div>
                      <div className="text-xs text-slate-400 font-num">
                        {formatHabitValue(h.target, h.unit)} / day · {h.durationDays}d timer · Due{' '}
                        {h.dailyDeadlineTime}
                      </div>
                    </div>
                  </div>
                  <SlidersHorizontal className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => onOpenGoalEditor(null)}
                className="w-full flex items-center justify-center gap-2 px-5 py-3.5 min-h-[52px] text-xs font-bold hover:bg-white/60 dark:hover:bg-slate-800/40 transition-colors"
                style={{ color: palette.primary }}
              >
                <Plus className="w-4 h-4" />
                <span>Create Productivity Goal</span>
              </button>
              {onOpenFocusLock && (
                <button
                  type="button"
                  onClick={onOpenFocusLock}
                  className="w-full flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <span>Manage Distraction Lock Apps</span>
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* APPEARANCE Section */}
      <section className="space-y-2">
        <h3 className="px-2 text-[11px] font-bold tracking-[0.12em] uppercase text-slate-400 dark:text-slate-500">
          Appearance
        </h3>
        <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] shadow-[0_4px_20px_rgba(15,23,42,0.035)] divide-y divide-slate-200/50 dark:divide-slate-800/80 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowAppearance((v) => !v)}
            className="w-full flex items-center justify-between px-5 py-4 min-h-[56px] text-left hover:bg-slate-100/50 dark:hover:bg-slate-800/40 transition-colors"
          >
            <div className="flex items-center gap-3.5">
              <Palette className="w-4 h-4 text-slate-400" />
              <span className="text-sm font-medium text-slate-900 dark:text-white">
                Ring Color
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <span
                className="h-6 w-6 rounded-full shadow-xs"
                style={{ backgroundColor: palette.primary }}
              />
              <ChevronRight
                className={`w-4 h-4 text-slate-300 dark:text-slate-600 transition-transform ${
                  showAppearance ? 'rotate-90' : ''
                }`}
              />
            </div>
          </button>

          {showAppearance && (
            <div className="p-5 bg-[#EEF2EF]/40 dark:bg-slate-900/30 space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                {Object.values(RING_PALETTES).map((p) => {
                  const selected = profile.ringPalette === p.id;
                  const locked = isPaletteProOnly(p.id) && !isPro;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        if (locked) {
                          onOpenUpgrade('ring-palettes');
                          return;
                        }
                        void onUpdatePreferences({ ringPalette: p.id });
                      }}
                      className={`flex items-center justify-between gap-2 rounded-2xl px-3.5 py-3 text-xs font-semibold transition-all ${
                        selected
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm ring-2 ring-slate-900/10 dark:ring-white/20'
                          : 'bg-white/60 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 hover:bg-white'
                      }`}
                    >
                      <span className="truncate flex items-center gap-1.5">
                        <span className="truncate">{p.label}</span>
                        {locked && <Lock className="w-3 h-3 text-amber-500 shrink-0" />}
                      </span>
                      <span className="flex items-center -space-x-1 shrink-0">
                        <span
                          className="h-3.5 w-3.5 rounded-full ring-2 ring-white dark:ring-slate-900"
                          style={{ backgroundColor: p.primary }}
                        />
                        <span
                          className="h-3.5 w-3.5 rounded-full ring-2 ring-white dark:ring-slate-900"
                          style={{ backgroundColor: p.secondary }}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  {darkMode ? (
                    <Moon className="w-4 h-4 text-slate-400" />
                  ) : (
                    <Sun className="w-4 h-4 text-slate-400" />
                  )}
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Dark Appearance
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={darkMode}
                  onClick={onToggleDarkMode}
                  className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                    darkMode ? 'bg-[#19C463]' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                      darkMode ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* NOTIFICATIONS Section */}
      <section className="space-y-2">
        <h3 className="px-2 text-[11px] font-bold tracking-[0.12em] uppercase text-slate-400 dark:text-slate-500">
          Notifications
        </h3>
        <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] shadow-[0_4px_20px_rgba(15,23,42,0.035)] divide-y divide-slate-200/50 dark:divide-slate-800/80 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowNotifications((v) => !v)}
            className="w-full flex items-center justify-between px-5 py-4 min-h-[56px] text-left hover:bg-slate-100/50 dark:hover:bg-slate-800/40 transition-colors"
          >
            <div className="flex items-center gap-3.5">
              <Bell className="w-4 h-4 text-slate-400" />
              <span className="text-sm font-medium text-slate-900 dark:text-white">
                Notifications
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-num">
                {privateInfo.notificationsEnabled ? privateInfo.reminderTime : 'Off'}
              </span>
              <ChevronRight
                className={`w-4 h-4 text-slate-300 dark:text-slate-600 transition-transform ${
                  showNotifications ? 'rotate-90' : ''
                }`}
              />
            </div>
          </button>

          {showNotifications && (
            <div className="p-5 bg-[#EEF2EF]/40 dark:bg-slate-900/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Daily Streak Reminder
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Notify before midnight if goals are incomplete
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="time"
                    value={privateInfo.reminderTime}
                    onChange={(e) => onUpdatePreferences({ reminderTime: e.target.value })}
                    className="h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 px-2.5 text-xs font-num text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    role="switch"
                    aria-checked={privateInfo.notificationsEnabled}
                    onClick={() =>
                      onUpdatePreferences({
                        notificationsEnabled: !privateInfo.notificationsEnabled,
                      })
                    }
                    className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                      privateInfo.notificationsEnabled
                        ? 'bg-[#19C463]'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                        privateInfo.notificationsEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                {onTestNotification && (
                  <button
                    type="button"
                    onClick={() => void onTestNotification()}
                    className="text-xs font-semibold hover:underline"
                    style={{ color: palette.primary }}
                  >
                    Send Test Deadline Notification
                  </button>
                )}
                {onOpenOnboarding && (
                  <button
                    type="button"
                    onClick={() => onOpenOnboarding(3)}
                    className="text-xs font-semibold text-slate-500 hover:underline"
                  >
                    Notifications Setup Wizard
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ACCOUNT Section */}
      <section className="space-y-2">
        <h3 className="px-2 text-[11px] font-bold tracking-[0.12em] uppercase text-slate-400 dark:text-slate-500">
          Account
        </h3>
        <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] shadow-[0_4px_20px_rgba(15,23,42,0.035)] divide-y divide-slate-200/50 dark:divide-slate-800/80 overflow-hidden">
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="w-full flex items-center justify-between px-5 py-4 min-h-[56px] text-left hover:bg-slate-100/50 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex items-center gap-3.5">
                <LogOut className="w-4 h-4 text-slate-400" />
                <span className="text-sm font-medium text-slate-900 dark:text-white">
                  Sign Out
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="w-full flex items-center justify-between px-5 py-4 min-h-[56px] text-left hover:bg-slate-100/50 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex items-center gap-3.5">
                <LogIn className="w-4 h-4" style={{ color: palette.primary }} />
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  Sign in with Google to Sync Cloud
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
            </button>
          )}

          {!isInstalled && (isInstallable || isIOS) && (
            <button
              type="button"
              onClick={isInstallable ? install : () => setShowIOSGuide(true)}
              className="w-full flex items-center justify-between px-5 py-4 min-h-[56px] text-left hover:bg-slate-100/50 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex items-center gap-3.5">
                <Download className="w-4 h-4 text-slate-400" />
                <span className="text-sm font-medium text-slate-900 dark:text-white">
                  {isInstallable ? 'Install App on Device' : 'Install on iPhone / iPad'}
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
            </button>
          )}
        </div>
        {authError && (
          <p className="px-2 text-xs text-rose-600 dark:text-rose-400">{authError}</p>
        )}
      </section>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#171E1B] p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Install on iPhone / iPad
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              1. Tap the <strong>Share</strong> button in Safari toolbar.
              <br />
              2. Scroll down and tap <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
