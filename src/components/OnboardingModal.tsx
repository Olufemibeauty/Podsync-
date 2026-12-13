import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Check,
  Flame,
  Shield,
  Sparkles,
  Timer,
  Users,
} from 'lucide-react';
import { PRESET_DISTRACTIONS } from '../lib/distractions';
import { BillingCycle, RingPalette } from '../types/habit';

const TIMER_PREFS_KEY = 'podsync_timer_prefs_v1';
const ONBOARDING_PREFS_KEY = 'podsync_onboarding_prefs_v1';
const FOCUS_GOAL_OPTIONS = [15, 25, 45, 60, 90, 120];
const TOTAL_PROGRESS_STEPS = 9;
export const NOTIFICATIONS_STEP: StartupStep = 10;

export type StartupStep = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

interface OnboardingModalProps {
  open: boolean;
  initialStep?: StartupStep;
  lockedDistractions: string[];
  palette: RingPalette;
  isPro: boolean;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSaveDistractions: (selectedIds: string[]) => Promise<void>;
  onUpdateNotifications: (enabled: boolean) => Promise<void>;
  onActivatePro: (cycle: BillingCycle) => Promise<void>;
}

const INTRO_SLIDES = [
  {
    id: 'health-recap',
    caption: 'Habit Health & Weekly Recap',
    headline: 'Your phone is now a focus & habit coach',
  },
  {
    id: 'streak-engine',
    caption: 'Daily Streaks & Consistency',
    headline: 'Build unstoppable streaks one day at a time',
  },
  {
    id: 'focus-shield',
    caption: 'Pod Sync & Distraction Shield',
    headline: 'Lock distractions until your goals are done',
  },
] as const;

const FOCUS_STYLES = [
  { id: 'solo', label: 'Solo Deep Work' },
  { id: 'duo', label: 'Accountability Duo' },
  { id: 'both', label: 'Both Solo & Partner' },
];

const TRACKING_EXPERIENCE = [
  { id: 'stopped', label: 'I tried before but stopped' },
  { id: 'active', label: 'Yes, and I still do' },
  { id: 'never', label: 'No, never' },
];

const BIGGEST_CHALLENGES = [
  { id: 'social', label: 'Social media distractions' },
  { id: 'time', label: 'Not enough time' },
  { id: 'consistency', label: 'Staying consistent' },
];

const FOCUS_AREAS = [
  { id: 'deep-work', label: 'Deep Work & Career' },
  { id: 'study', label: 'Study & Learning' },
  { id: 'fitness', label: 'Fitness & Health' },
  { id: 'mindfulness', label: 'Mindfulness & Sleep' },
  { id: 'detox', label: 'Digital Detox' },
];

const PEAK_TIMES = [
  { id: 'morning', label: 'Early Morning (6–10 AM)' },
  { id: 'midday', label: 'Midday Flow (10 AM–3 PM)' },
  { id: 'evening', label: 'Evening Focus (4–9 PM)' },
  { id: 'night', label: 'Night Owl (9 PM+)' },
];

const WEEKLY_COMMITMENTS = [
  { id: 3, label: '3 days / week · Starter pace' },
  { id: 5, label: '5 days / week · Balanced rhythm' },
  { id: 6, label: '6 days / week · High drive' },
  { id: 7, label: '7 days / week · Unstoppable' },
];

const TAILORING_MESSAGES = [
  { title: 'Analyzing your focus style', sub: 'Customizing sprint cadence & accountability pods' },
  { title: 'Configuring Social Shield & Real Logos', sub: 'Preparing strict blocklists for social apps' },
  { title: 'Calibrating streak & Pro engine', sub: 'Setting up your elite productivity workspace' },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  initialStep = 0,
  lockedDistractions,
  palette,
  isPro,
  onClose,
  onSignIn,
  onSaveDistractions,
  onUpdateNotifications,
  onActivatePro,
}) => {
  const [step, setStep] = useState<StartupStep>(initialStep);
  const [introSlide, setIntroSlide] = useState<number>(0);
  const [focusStyle, setFocusStyle] = useState<string>('solo');
  const [experience, setExperience] = useState<string>('');
  const [challenge, setChallenge] = useState<string>('');
  const [focusAreas, setFocusAreas] = useState<string[]>(['deep-work']);
  const [peakTime, setPeakTime] = useState<string>('morning');
  const [weeklyDays, setWeeklyDays] = useState<number>(5);
  const [dailyFocusTarget, setDailyFocusTarget] = useState<number>(45);
  const [selectedApps, setSelectedApps] = useState<string[]>(lockedDistractions);
  const [tailorPhase, setTailorPhase] = useState<number>(0);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('annual');

  useEffect(() => {
    setStep(initialStep);
    if (initialStep === 0) {
      setIntroSlide(0);
    }
  }, [initialStep, open]);

  // Intro slideshow auto-advance while on Step 0 (always starts at slide 0 with attached image)
  useEffect(() => {
    if (!open || step !== 0) return;
    const timer = window.setInterval(() => {
      setIntroSlide((prev) => (prev + 1) % INTRO_SLIDES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [open, step]);

  // Slower, deliberate tailoring step (9.6 seconds total across 3 smooth phases)
  useEffect(() => {
    if (!open || step !== 11) return;
    setTailorPhase(0);
    const t1 = window.setTimeout(() => setTailorPhase(1), 3200);
    const t2 = window.setTimeout(() => setTailorPhase(2), 6400);
    const t3 = window.setTimeout(() => setStep(12), 9600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [open, step]);

  if (!open) return null;

  const toggleApp = (id: string) => {
    setSelectedApps((prev) =>
      prev.includes(id) ? prev.filter((k) => k !== id) : [...prev, id]
    );
  };

  const toggleFocusArea = (id: string) => {
    setFocusAreas((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const handleSelectChallenge = (id: string) => {
    setChallenge(id);
    if (id === 'social') {
      setSelectedApps((prev) => {
        const defaults = ['facebook', 'instagram', 'tiktok', 'x'];
        return Array.from(new Set([...prev, ...defaults]));
      });
    } else if (id === 'time') {
      setDailyFocusTarget(25);
    }
    setStep(4);
  };

  const saveFocusTargetPref = (mins: number) => {
    try {
      const raw = localStorage.getItem(TIMER_PREFS_KEY);
      const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      const sprintMins = mins <= 25 ? mins : 25;
      localStorage.setItem(
        TIMER_PREFS_KEY,
        JSON.stringify({ ...parsed, focusMins: sprintMins })
      );
      localStorage.setItem(
        ONBOARDING_PREFS_KEY,
        JSON.stringify({
          focusStyle,
          experience,
          challenge,
          focusAreas,
          peakTime,
          weeklyDays,
          dailyFocusTarget: mins,
        })
      );
    } catch {
      // ignore storage errors
    }
  };

  const handleSaveDistractions = async () => {
    const customKeep = lockedDistractions.filter((x) => x.startsWith('custom|'));
    await onSaveDistractions([
      ...selectedApps.filter((x) => !x.startsWith('custom|')),
      ...customKeep,
    ]);
    setStep(NOTIFICATIONS_STEP);
  };

  const handleNotifications = async (allow: boolean) => {
    if (allow && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // Ignore browser notification denial
      }
    }
    await onUpdateNotifications(allow);
    setStep(11);
  };

  const handleFinishOnboarding = async () => {
    saveFocusTargetPref(dailyFocusTarget);
    if (!isPro) {
      await onActivatePro(billingCycle);
    }
    onClose();
  };

  const handleSignInFromSplash = async () => {
    await onSignIn();
    onClose();
  };

  const progressRatio =
    step >= 1 && step <= TOTAL_PROGRESS_STEPS ? step / TOTAL_PROGRESS_STEPS : 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101412] sm:bg-slate-950/70 sm:backdrop-blur-md sm:p-4">
      <div className="w-full h-[100dvh] sm:h-[780px] sm:max-h-[92vh] sm:max-w-[430px] sm:rounded-[36px] overflow-hidden shadow-2xl flex flex-col bg-[#F5F6F5] dark:bg-[#101513] text-slate-900 dark:text-white relative">
        {/* STEP 0: Fullscreen Hero Splash with Intro Slideshow */}
        {step === 0 && (
          <div className="relative flex-1 flex flex-col justify-between bg-gradient-to-b from-[#1E2622] via-[#121815] to-[#0B0E0C] text-white p-6 overflow-hidden">
            <div
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full blur-3xl opacity-25"
              style={{ backgroundColor: palette.primary }}
            />

            <div className="relative z-10 flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider uppercase text-white/55">
                {INTRO_SLIDES[introSlide].caption}
              </span>
              <div className="h-9 px-3.5 rounded-full bg-white text-slate-900 text-xs font-bold inline-flex items-center gap-1.5 shadow-sm">
                <span aria-hidden="true">🌐</span>
                <span>EN</span>
              </div>
            </div>

            <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-3 gap-3">
              <div className="w-[228px] h-[368px] rounded-[34px] bg-[#FAFBF9] text-slate-900 shadow-[0_24px_60px_rgba(0,0,0,0.55)] border-[6px] border-[#1F2421] -rotate-2 overflow-hidden flex flex-col">
                {introSlide === 0 && (
                  <div className="relative w-full h-full bg-[#EDF3F0]">
                    <img
                      src="/assets/aistudio/20261213_092803_e7a65ef3.jpg"
                      alt="PodSync Habit Health & Weekly Recap preview"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                )}

                {introSlide === 1 && (
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-700 px-1">
                      <span>9:41</span>
                      <div className="h-3.5 w-16 rounded-full bg-slate-900" />
                      <span>100%</span>
                    </div>

                    <div className="py-3 text-center">
                      <div className="inline-flex items-center justify-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-400 fill-amber-400" />
                        <span className="text-[46px] leading-none font-extrabold text-amber-500 font-display drop-shadow-2xs">
                          1
                        </span>
                        <Sparkles className="w-4 h-4 text-amber-400 fill-amber-400" />
                      </div>
                      <div className="mt-1 text-base font-extrabold tracking-tight text-slate-900 font-display">
                        day streak
                      </div>
                      <p className="mt-1 text-[10px] text-slate-400 leading-snug px-2">
                        Amazing! Each focused day counts towards achieving your goal!
                      </p>
                    </div>

                    <div className="grid grid-cols-7 gap-1 rounded-2xl bg-[#EEF2EF] p-2 text-center">
                      {['TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN', 'MON'].map((d, idx) => (
                        <div key={d} className="flex flex-col items-center gap-1">
                          <span className="text-[8px] font-bold text-slate-400">{d}</span>
                          <span
                            className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${
                              idx === 0
                                ? 'text-white'
                                : idx === 6
                                ? 'bg-purple-100 text-purple-600'
                                : 'bg-slate-200/80 text-slate-400'
                            }`}
                            style={idx === 0 ? { backgroundColor: palette.primary } : undefined}
                          >
                            {idx === 0 ? '✓' : idx === 6 ? '★' : ''}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1.5 pt-2">
                      <div className="h-8 rounded-full bg-[#161B19] text-white text-[10px] font-bold flex items-center justify-center">
                        Lock Distractions
                      </div>
                      <div className="text-center text-[10px] font-semibold text-slate-400">
                        Continue
                      </div>
                    </div>
                  </div>
                )}

                {introSlide === 2 && (
                  <div className="p-4 flex-1 flex flex-col justify-between bg-[#F7F9F8]">
                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-700 px-1">
                      <span>9:41</span>
                      <div className="h-3.5 w-16 rounded-full bg-slate-900" />
                      <span>100%</span>
                    </div>

                    <div className="rounded-2xl bg-white p-3.5 shadow-2xs space-y-2 text-center">
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-[#161B19] text-white">
                        <Shield className="w-5 h-5" />
                      </div>
                      <div className="text-sm font-extrabold text-slate-900 font-display">
                        Focus Shield Active
                      </div>
                      <p className="text-[10px] text-slate-500 leading-snug">
                        Social feeds stay locked while you complete your daily deep work sprint.
                      </p>
                    </div>

                    <div className="space-y-2">
                      {['Instagram · Locked', 'TikTok · Locked', 'YouTube · Locked'].map((row) => (
                        <div
                          key={row}
                          className="h-8 rounded-xl bg-white px-3 flex items-center justify-between text-[10px] font-bold text-slate-700"
                        >
                          <span>{row}</span>
                          <span className="h-2 w-2 rounded-full bg-amber-500" />
                        </div>
                      ))}
                    </div>

                    <div className="h-8 rounded-full bg-[#161B19] text-white text-[10px] font-bold flex items-center justify-center">
                      25:00 Deep Focus
                    </div>
                  </div>
                )}
              </div>

              {/* Slideshow Indicator Dots */}
              <div className="flex items-center gap-1.5" role="tablist" aria-label="Intro slides">
                {INTRO_SLIDES.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Slide ${idx + 1}: ${s.caption}`}
                    aria-selected={introSlide === idx}
                    onClick={() => setIntroSlide(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      introSlide === idx ? 'w-6 bg-white' : 'w-1.5 bg-white/35 hover:bg-white/60'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="relative z-10 space-y-4 pt-1 pb-[env(safe-area-inset-bottom)]">
              <h1 className="text-[26px] leading-[1.15] font-extrabold tracking-tight text-center font-display">
                {INTRO_SLIDES[introSlide].headline}
              </h1>

              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-full h-14 rounded-full bg-white text-slate-900 text-base font-extrabold shadow-lg hover:bg-slate-100 active:scale-[0.99] transition-all font-display"
              >
                That&apos;s Good!
              </button>

              <p className="text-center text-xs text-white/70">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => void handleSignInFromSplash()}
                  className="font-bold text-white underline underline-offset-2 hover:text-emerald-300"
                >
                  Sign In
                </button>
              </p>
            </div>
          </div>
        )}

        {/* Top Progress Header for Steps 1..9 */}
        {step >= 1 && step <= TOTAL_PROGRESS_STEPS && (
          <div className="shrink-0 px-5 pt-5 pb-3 flex items-center gap-4">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1) as StartupStep)}
              aria-label="Back"
              className="flex h-10 w-10 -ml-1.5 items-center justify-center rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#161B19] dark:bg-white transition-all duration-300"
                style={{ width: `${Math.round(progressRatio * 100)}%` }}
              />
            </div>
            <span className="text-xs font-bold text-slate-400 font-num">
              {step}/{TOTAL_PROGRESS_STEPS}
            </span>
          </div>
        )}

        {/* STEP 1: Choose Focus Style */}
        {step === 1 && (
          <div className="flex-1 flex flex-col justify-between px-6 pt-4 pb-7 overflow-y-auto">
            <div className="space-y-6">
              <div className="text-center space-y-2">
                <h2 className="text-[26px] leading-tight font-extrabold tracking-tight font-display">
                  Choose your focus style
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[280px] mx-auto leading-relaxed">
                  We use this information to personalize your daily sprints and accountability pod
                </p>
              </div>

              <div className="space-y-3 pt-2">
                {FOCUS_STYLES.map((opt) => {
                  const selected = focusStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFocusStyle(opt.id)}
                      className={`w-full h-14 rounded-2xl px-5 text-sm font-bold transition-all shadow-[0_2px_10px_rgba(15,23,42,0.03)] ${
                        selected
                          ? 'bg-[#161B19] text-white dark:bg-white dark:text-slate-900'
                          : 'bg-white dark:bg-[#171E1B] text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full h-13 rounded-full bg-[#161B19] dark:bg-white text-white dark:text-slate-900 text-sm font-bold shadow-sm hover:opacity-95 transition-opacity font-display"
            >
              Continue
            </button>
          </div>
        )}

        {/* STEP 2: Have you tracked habits or focus before? */}
        {step === 2 && (
          <div className="flex-1 flex flex-col justify-between px-6 pt-4 pb-7 overflow-y-auto">
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-[26px] leading-tight font-extrabold tracking-tight font-display">
                  Have you ever tracked habits or focus?
                </h2>
              </div>

              <div className="space-y-3 pt-2">
                {TRACKING_EXPERIENCE.map((opt) => {
                  const selected = experience === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setExperience(opt.id)}
                      className={`w-full h-14 rounded-2xl px-5 text-sm font-bold transition-all shadow-[0_2px_10px_rgba(15,23,42,0.03)] ${
                        selected
                          ? 'bg-[#161B19] text-white dark:bg-white dark:text-slate-900'
                          : 'bg-white dark:bg-[#171E1B] text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={!experience}
              onClick={() => setStep(3)}
              className={`w-full h-13 rounded-full text-sm font-bold shadow-sm transition-all font-display ${
                experience
                  ? 'bg-[#161B19] dark:bg-white text-white dark:text-slate-900 hover:opacity-95'
                  : 'bg-slate-300 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              Continue
            </button>
          </div>
        )}

        {/* STEP 3: What's your biggest challenge? */}
        {step === 3 && (
          <div className="flex-1 flex flex-col justify-between px-6 pt-4 pb-7 overflow-y-auto">
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-[26px] leading-tight font-extrabold tracking-tight font-display">
                  What&apos;s your biggest challenge?
                </h2>
              </div>

              <div className="space-y-3 pt-2">
                {BIGGEST_CHALLENGES.map((opt) => {
                  const selected = challenge === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectChallenge(opt.id)}
                      className={`w-full h-14 rounded-2xl px-5 text-sm font-bold transition-all shadow-[0_2px_10px_rgba(15,23,42,0.03)] ${
                        selected
                          ? 'bg-[#161B19] text-white dark:bg-white dark:text-slate-900'
                          : 'bg-white dark:bg-[#171E1B] text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="text-center text-[11px] text-slate-400">
              Select one to continue
            </div>
          </div>
        )}

        {/* STEP 4: 92% Social Proof Card */}
        {step === 4 && (
          <div className="flex-1 flex flex-col justify-between px-6 pt-6 pb-7">
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6">
              <div className="relative inline-flex items-center justify-center px-6 py-4">
                <span
                  className="text-[76px] leading-none font-black tracking-tighter text-amber-400 font-display select-none"
                  style={{ WebkitTextStroke: '3px #161B19' }}
                >
                  92
                </span>
                <span
                  className="text-3xl font-black text-amber-400 -mt-9 ml-0.5 font-display"
                  style={{ WebkitTextStroke: '2px #161B19' }}
                >
                  %
                </span>
                <span
                  className="absolute -top-1 left-2 flex h-9 w-9 items-center justify-center rounded-full text-white shadow-md -rotate-12"
                  style={{ backgroundColor: palette.primary }}
                >
                  <Flame className="w-4 h-4 fill-current" />
                </span>
                <span className="absolute -bottom-1 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-[#161B19] text-amber-400 shadow-md rotate-12">
                  <Sparkles className="w-4 h-4 fill-current" />
                </span>
              </div>

              <h2 className="text-[24px] leading-snug font-extrabold tracking-tight text-slate-900 dark:text-white max-w-[270px] font-display">
                of PodSync users are still on track after six months
              </h2>
            </div>

            <div className="space-y-4">
              <p className="text-center text-[11px] text-slate-400">
                Based on PodSync pod &amp; sprint consistency logs, 2026
              </p>
              <button
                type="button"
                onClick={() => setStep(5)}
                className="w-full h-13 rounded-full bg-[#161B19] dark:bg-white text-white dark:text-slate-900 text-sm font-bold shadow-sm hover:opacity-95 transition-opacity font-display"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: Focus Areas Multi-Select Form */}
        {step === 5 && (
          <div className="flex-1 flex flex-col justify-between px-6 pt-4 pb-7 overflow-y-auto">
            <div className="space-y-5">
              <div className="text-center space-y-2">
                <h2 className="text-[26px] leading-tight font-extrabold tracking-tight font-display">
                  What are you building first?
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[280px] mx-auto leading-relaxed">
                  Select one or more focus areas so we can shape your starter habits
                </p>
              </div>

              <div className="space-y-2.5 pt-1">
                {FOCUS_AREAS.map((opt) => {
                  const selected = focusAreas.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleFocusArea(opt.id)}
                      className={`w-full h-14 rounded-2xl px-5 flex items-center justify-between text-sm font-bold transition-all shadow-[0_2px_10px_rgba(15,23,42,0.03)] ${
                        selected
                          ? 'bg-[#161B19] text-white dark:bg-white dark:text-slate-900'
                          : 'bg-white dark:bg-[#171E1B] text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep(6)}
              className="mt-4 w-full h-13 rounded-full bg-[#161B19] dark:bg-white text-white dark:text-slate-900 text-sm font-bold shadow-sm hover:opacity-95 transition-opacity font-display"
            >
              Continue ({focusAreas.length})
            </button>
          </div>
        )}

        {/* STEP 6: Peak Productivity Window Form */}
        {step === 6 && (
          <div className="flex-1 flex flex-col justify-between px-6 pt-4 pb-7 overflow-y-auto">
            <div className="space-y-6">
              <div className="text-center space-y-2">
                <h2 className="text-[26px] leading-tight font-extrabold tracking-tight font-display">
                  When do you focus best?
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[280px] mx-auto leading-relaxed">
                  We schedule your core deep-work blocks and reminders around your peak hours
                </p>
              </div>

              <div className="space-y-3 pt-1">
                {PEAK_TIMES.map((opt) => {
                  const selected = peakTime === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPeakTime(opt.id)}
                      className={`w-full h-14 rounded-2xl px-5 text-sm font-bold transition-all shadow-[0_2px_10px_rgba(15,23,42,0.03)] ${
                        selected
                          ? 'bg-[#161B19] text-white dark:bg-white dark:text-slate-900'
                          : 'bg-white dark:bg-[#171E1B] text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep(7)}
              className="w-full h-13 rounded-full bg-[#161B19] dark:bg-white text-white dark:text-slate-900 text-sm font-bold shadow-sm hover:opacity-95 transition-opacity font-display"
            >
              Continue
            </button>
          </div>
        )}

        {/* STEP 7: Weekly Consistency Commitment Form */}
        {step === 7 && (
          <div className="flex-1 flex flex-col justify-between px-6 pt-4 pb-7 overflow-y-auto">
            <div className="space-y-6">
              <div className="text-center space-y-2">
                <h2 className="text-[26px] leading-tight font-extrabold tracking-tight font-display">
                  Choose your weekly commitment
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[280px] mx-auto leading-relaxed">
                  Steady days beat burnout — pick a target you can hit every week
                </p>
              </div>

              <div className="space-y-3 pt-1">
                {WEEKLY_COMMITMENTS.map((opt) => {
                  const selected = weeklyDays === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setWeeklyDays(opt.id)}
                      className={`w-full h-14 rounded-2xl px-5 text-sm font-bold transition-all shadow-[0_2px_10px_rgba(15,23,42,0.03)] ${
                        selected
                          ? 'bg-[#161B19] text-white dark:bg-white dark:text-slate-900'
                          : 'bg-white dark:bg-[#171E1B] text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep(8)}
              className="w-full h-13 rounded-full bg-[#161B19] dark:bg-white text-white dark:text-slate-900 text-sm font-bold shadow-sm hover:opacity-95 transition-opacity font-display"
            >
              Continue ({weeklyDays}d / week)
            </button>
          </div>
        )}

        {/* STEP 8: Daily Focus Target Wheel Picker */}
        {step === 8 && (
          <div className="flex-1 flex flex-col justify-between px-6 pt-4 pb-7">
            <div className="text-center space-y-2">
              <h2 className="text-[26px] leading-tight font-extrabold tracking-tight font-display">
                What&apos;s your daily focus goal?
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[280px] mx-auto leading-relaxed">
                Sharing your target helps us customize your sprint timer and daily shield plan
              </p>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center py-4 space-y-1.5">
              {FOCUS_GOAL_OPTIONS.map((mins) => {
                const selectedIdx = FOCUS_GOAL_OPTIONS.indexOf(dailyFocusTarget);
                const idx = FOCUS_GOAL_OPTIONS.indexOf(mins);
                const distance = Math.abs(idx - selectedIdx);
                const isSelected = distance === 0;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDailyFocusTarget(mins)}
                    className={`w-64 h-12 rounded-2xl flex items-center justify-center font-num transition-all ${
                      isSelected
                        ? 'bg-slate-200/80 dark:bg-slate-800 text-2xl font-extrabold text-slate-900 dark:text-white shadow-2xs scale-105'
                        : distance === 1
                        ? 'text-lg font-bold text-slate-400 dark:text-slate-500'
                        : 'text-base font-semibold text-slate-300 dark:text-slate-600'
                    }`}
                  >
                    {mins} min / day
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                saveFocusTargetPref(dailyFocusTarget);
                setStep(9);
              }}
              className="w-full h-13 rounded-full bg-[#161B19] dark:bg-white text-white dark:text-slate-900 text-sm font-bold shadow-sm hover:opacity-95 transition-opacity font-display"
            >
              Continue ({dailyFocusTarget}m)
            </button>
          </div>
        )}

        {/* STEP 9: Lock Your Distractions */}
        {step === 9 && (
          <div className="flex-1 flex flex-col justify-between px-6 pt-3 pb-7 min-h-0">
            <div className="space-y-4 flex-1 min-h-0 flex flex-col">
              <div className="text-center space-y-1.5">
                <h2 className="text-[26px] leading-tight font-extrabold tracking-tight font-display">
                  Lock your distractions
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[290px] mx-auto">
                  Selected social apps stay locked in Focus Shield until your daily goals finish
                </p>
              </div>

              <div className="space-y-2 flex-1 overflow-y-auto pr-1 py-1">
                {PRESET_DISTRACTIONS.map((app) => {
                  const checked = selectedApps.includes(app.id);
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => toggleApp(app.id)}
                      className="w-full rounded-2xl bg-white dark:bg-[#171E1B] px-4 py-3 flex items-center justify-between gap-3 text-left shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:border-slate-300 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
                          style={{
                            background:
                              app.id === 'instagram'
                                ? 'radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285AEB 90%)'
                                : app.accent,
                          }}
                        >
                          {app.id === 'facebook' && (
                            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                            </svg>
                          )}
                          {app.id === 'instagram' && (
                            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                              <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                            </svg>
                          )}
                          {app.id === 'tiktok' && (
                            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                              <path d="M19.589 6.686a4.793 4.793 0 0 1-3.77-4.242V2h-3.445v13.672a2.896 2.896 0 0 1-5.201 1.743l-.002-.001.002-.001a2.895 2.895 0 0 1 3.183-4.51v-3.5a6.329 6.329 0 0 0-5.394 10.692 6.33 6.33 0 0 0 10.857-4.424V8.687a8.182 8.182 0 0 0 4.773 1.526V6.79a4.853 4.853 0 0 1-1.015-.104z" />
                            </svg>
                          )}
                          {app.id === 'x' && (
                            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                            </svg>
                          )}
                          {app.id === 'youtube' && (
                            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                              <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                            </svg>
                          )}
                          {app.id === 'reddit' && (
                            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                              <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.348.632 4.374 1.589.387-.367.922-.596 1.517-.596 1.248 0 2.26 1.012 2.26 2.26 0 .857-.48 1.597-1.187 1.972.036.236.055.477.055.72 0 3.65-4.137 6.619-9.24 6.619S2.76 17.514 2.76 13.864c0-.244.02-.485.056-.72A2.25 2.25 0 0 1 1.63 11.17c0-1.248 1.012-2.26 2.26-2.26.595 0 1.13.229 1.517.596 1.026-.957 2.55-1.519 4.374-1.589l.88-4.116 3.19.673a1.253 1.253 0 0 1 .49-.102z" />
                            </svg>
                          )}
                          {app.id !== 'facebook' &&
                            app.id !== 'instagram' &&
                            app.id !== 'tiktok' &&
                            app.id !== 'x' &&
                            app.id !== 'youtube' &&
                            app.id !== 'reddit' &&
                            app.name.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {app.name}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {app.category}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                          checked
                            ? 'border-transparent text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                        style={checked ? { backgroundColor: palette.primary } : undefined}
                      >
                        {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleSaveDistractions()}
              className="mt-4 w-full h-13 rounded-full bg-[#161B19] dark:bg-white text-white dark:text-slate-900 text-sm font-bold shadow-sm hover:opacity-95 transition-opacity font-display"
            >
              Save &amp; Continue ({selectedApps.length})
            </button>
          </div>
        )}

        {/* STEP 10: Notifications Lockscreen Preview Card */}
        {step === NOTIFICATIONS_STEP && (
          <div className="flex-1 flex flex-col justify-between px-6 pt-4 pb-7 overflow-y-auto">
            <div className="flex-1 flex flex-col items-center justify-center space-y-7">
              <div className="relative w-full max-w-[320px] pt-6 pb-2 flex flex-col items-center">
                <div className="w-[230px] h-[160px] rounded-t-[36px] border-t-4 border-x-4 border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 flex items-center justify-center">
                  <span className="text-[52px] font-extrabold tracking-tight text-slate-200 dark:text-slate-700 font-num">
                    9:41
                  </span>
                </div>

                <div className="-mt-12 w-full rounded-[22px] bg-white dark:bg-[#171E1B] p-4 shadow-[0_14px_34px_rgba(15,23,42,0.1)] border border-slate-100 dark:border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="flex h-6 w-6 items-center justify-center rounded-lg text-white"
                        style={{ backgroundColor: palette.primary }}
                      >
                        <Bell className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[11px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                        PODSYNC FOCUS
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400">9:41 AM</span>
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Got a sec to start your sprint?
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">
                    Take a moment to log your habit or lock distractions — every check-in builds your streak.
                  </p>
                </div>
              </div>

              <div className="text-center space-y-2">
                <h2 className="text-[24px] leading-tight font-extrabold tracking-tight font-display">
                  Hit your goal faster and easier 🚀
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[290px] mx-auto leading-relaxed">
                  Enable notifications so you never miss a sprint deadline or lose your daily streak.
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-3">
              <button
                type="button"
                onClick={() => void handleNotifications(true)}
                className="w-full h-13 rounded-full bg-[#161B19] dark:bg-white text-white dark:text-slate-900 text-sm font-bold shadow-sm hover:opacity-95 transition-opacity font-display"
              >
                Allow Notifications
              </button>
              <button
                type="button"
                onClick={() => void handleNotifications(false)}
                className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                Maybe later
              </button>
            </div>
          </div>
        )}

        {/* STEP 11: Tailoring Your Program (Original Layout, Longer Duration) */}
        {step === 11 && (
          <div className="flex-1 flex flex-col items-center justify-between px-6 py-12 text-center">
            <div className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              Tailoring your program
            </div>

            <div className="relative flex items-center justify-center">
              <svg className="w-24 h-24 animate-spin" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r="40"
                  fill="none"
                  stroke="rgba(148,163,184,0.22)"
                  strokeWidth="8"
                />
                <circle
                  cx="48"
                  cy="48"
                  r="40"
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray="95 252"
                />
              </svg>
            </div>

            <div className="space-y-2 max-w-[260px]">
              <div className="text-xs font-semibold text-slate-400">
                {TAILORING_MESSAGES[tailorPhase]?.title || TAILORING_MESSAGES[0].title}
              </div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white font-display">
                {dailyFocusTarget} min daily focus plan
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {TAILORING_MESSAGES[tailorPhase]?.sub || TAILORING_MESSAGES[0].sub}
              </div>
            </div>
          </div>
        )}

        {/* STEP 12: Unlock PodSync Pro (Payment Plan) */}
        {step === 12 && (
          <div className="flex-1 flex flex-col justify-between px-6 pt-5 pb-7 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between mb-4">
                <button
                  type="button"
                  onClick={() => setStep(NOTIFICATIONS_STEP)}
                  aria-label="Back"
                  className="flex h-9 w-9 -ml-1.5 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              </div>

              <h2 className="text-[24px] leading-tight font-extrabold tracking-tight text-center font-display mb-6">
                Unlock PodSync Pro to reach your goals faster
              </h2>

              <div className="space-y-4">
                {[
                  {
                    icon: Shield,
                    title: 'Social Media Focus Shield',
                    desc: `Block ${selectedApps.length || 4} distracting apps automatically while timers run`,
                  },
                  {
                    icon: Users,
                    title: 'Partner Pods & Live Nudge',
                    desc: 'Stay consistent with shared goals, live sprints, and daily streaks',
                  },
                  {
                    icon: BarChart3,
                    title: 'Studio Audio & Deep Insights',
                    desc: 'Layered ambient focus soundscapes and weekly progress analytics',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="flex items-start gap-3.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#161B19] text-white dark:bg-white dark:text-slate-900">
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {item.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 leading-snug">
                          {item.desc}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 pt-6">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`rounded-2xl p-3.5 text-left border-2 transition-all bg-white dark:bg-[#171E1B] ${
                    billingCycle === 'monthly'
                      ? 'border-[#161B19] dark:border-white'
                      : 'border-slate-200 dark:border-slate-800 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Monthly</span>
                    <span
                      className={`h-4 w-4 rounded-full border flex items-center justify-center ${
                        billingCycle === 'monthly'
                          ? 'bg-[#161B19] border-[#161B19] text-white dark:bg-white dark:text-slate-900'
                          : 'border-slate-300'
                      }`}
                    >
                      {billingCycle === 'monthly' && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-extrabold font-num">$4.99 / mo</div>
                </button>

                <button
                  type="button"
                  onClick={() => setBillingCycle('annual')}
                  className={`rounded-2xl p-3.5 text-left border-2 transition-all bg-white dark:bg-[#171E1B] ${
                    billingCycle === 'annual'
                      ? 'border-[#161B19] dark:border-white'
                      : 'border-slate-200 dark:border-slate-800 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Yearly (Best)</span>
                    <span
                      className={`h-4 w-4 rounded-full border flex items-center justify-center ${
                        billingCycle === 'annual'
                          ? 'bg-[#161B19] border-[#161B19] text-white dark:bg-white dark:text-slate-900'
                          : 'border-slate-300'
                      }`}
                    >
                      {billingCycle === 'annual' && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-extrabold font-num">$2.49 / mo</div>
                </button>
              </div>

              <button
                type="button"
                onClick={() => void handleFinishOnboarding()}
                className="w-full h-13 rounded-full bg-[#161B19] dark:bg-white text-white dark:text-slate-900 text-sm font-extrabold shadow-md hover:opacity-95 active:scale-[0.99] transition-all font-display inline-flex items-center justify-center gap-2"
              >
                <Timer className="w-4 h-4" />
                <span>Start 4-Day Free Trial</span>
              </button>

              <p className="text-center text-[11px] text-slate-400">
                {billingCycle === 'annual'
                  ? '4-day free trial · Then $29.99 annually · Cancel anytime'
                  : '4-day free trial · Then $4.99 monthly · Cancel anytime'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
