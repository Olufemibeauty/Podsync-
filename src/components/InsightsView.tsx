import React, { useMemo, useState } from 'react';
import {
  Flame,
  Info,
  Lock,
  MessageSquare,
  Plus,
  Send,
  Share2,
  ShieldCheck,
  Snowflake,
  Star,
  Sun,
  Target,
  Timer,
  Trophy,
  Users,
} from 'lucide-react';
import {
  formatShortDisplayDate,
  formatWeekRangeLabel,
  getPodSprintStatus,
  getRecentDateKeys,
  parseDateKey,
  parseHighlightValue,
} from '../lib/gamification';
import { ProFeatureReason } from '../lib/proFeatures';
import {
  PARTNER_REACTION_PULSES,
  computePeakEnergyProfile,
} from '../lib/productivityPlus';
import {
  DailyLog,
  HabitGoal,
  PodInfo,
  PodMemberSummary,
  RingPalette,
  UserProfile,
} from '../types/habit';
import { HabitIconBadge } from './HabitIconBadge';

interface InsightsViewProps {
  profile: UserProfile;
  habits: HabitGoal[];
  logsByDate: Record<string, DailyLog>;
  todayKey: string;
  nowMs?: number;
  pod: PodInfo | null;
  partner: PodMemberSummary | null;
  streakFreezes: number;
  canFreezeYesterday: boolean;
  palette: RingPalette;
  onPairUpClick?: () => void;
  onApplyFreeze?: () => Promise<void>;
  onJoinCoFocus?: (label: string, minutes: number) => void;
  onStartPodSprint?: (input: {
    title: string;
    days: number;
    targetPercent: number;
    stake?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onSendPartnerNudge?: (message: string) => Promise<{ ok: boolean; error?: string }>;
  isPro: boolean;
  onRequirePro: (reason: ProFeatureReason) => void;
  onOpenShareCard?: () => void;
}

const GreenSmileyIcon: React.FC<{ color: string; size?: number }> = ({
  color,
  size = 28,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 28 28"
    fill="none"
    aria-hidden="true"
  >
    <circle cx="14" cy="14" r="14" fill={color} />
    <circle cx="10.2" cy="11.5" r="1.35" fill="rgba(7, 68, 33, 0.55)" />
    <circle cx="17.8" cy="11.5" r="1.35" fill="rgba(7, 68, 33, 0.55)" />
    <path
      d="M9.6 16.2C10.8 18.2 12.3 19.1 14 19.1C15.7 19.1 17.2 18.2 18.4 16.2"
      stroke="rgba(7, 68, 33, 0.55)"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
  </svg>
);

const SunriseHorizonIllustration: React.FC = () => (
  <svg
    width="44"
    height="32"
    viewBox="0 0 44 32"
    fill="none"
    aria-hidden="true"
    className="shrink-0"
  >
    <defs>
      <radialGradient id="sunriseGlow" cx="50%" cy="80%" r="60%">
        <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.45" />
        <stop offset="65%" stopColor="#FBBF24" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#FBBF24" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="sunDisc" x1="22" y1="8" x2="22" y2="24" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FACC15" />
        <stop offset="100%" stopColor="#D97706" />
      </linearGradient>
    </defs>
    <ellipse cx="22" cy="21" rx="18" ry="13" fill="url(#sunriseGlow)" />
    <path
      d="M12.5 23C12.5 17.7533 16.7533 13.5 22 13.5C27.2467 13.5 31.5 17.7533 31.5 23H12.5Z"
      fill="url(#sunDisc)"
    />
    <line
      x1="5"
      y1="23.5"
      x2="39"
      y2="23.5"
      stroke="#C9B37E"
      strokeOpacity="0.55"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

export const InsightsView: React.FC<InsightsViewProps> = ({
  profile,
  habits,
  logsByDate,
  todayKey,
  nowMs = Date.now(),
  pod,
  partner,
  streakFreezes,
  canFreezeYesterday,
  palette,
  onPairUpClick,
  onApplyFreeze,
  onJoinCoFocus,
  onStartPodSprint,
  onSendPartnerNudge,
  isPro,
  onRequirePro,
  onOpenShareCard,
}) => {
  const [subject, setSubject] = useState<'pod' | 'self' | 'partner'>('pod');
  const [timeframe, setTimeframe] = useState<'7d' | '30d' | 'heatmap'>('7d');
  const [recapExpanded, setRecapExpanded] = useState(false);
  const [showHealthInfo, setShowHealthInfo] = useState(false);
  const [hoveredDayKey, setHoveredDayKey] = useState<string | null>(null);
  const [sprintFormOpen, setSprintFormOpen] = useState(false);
  const [sprintTitle, setSprintTitle] = useState('10-Day Focus Sprint');
  const [sprintDays, setSprintDays] = useState(10);
  const [sprintTarget, setSprintTarget] = useState(80);
  const [sprintStake, setSprintStake] = useState('');
  const [nudgeText, setNudgeText] = useState('');
  const [nudgeStatus, setNudgeStatus] = useState<string | null>(null);

  const hasPartner = Boolean(pod && partner);
  const effectiveSubject = !hasPartner && subject === 'partner' ? 'pod' : subject;

  const recent7Keys = useMemo(() => getRecentDateKeys(7, todayKey), [todayKey]);
  const recent30Keys = useMemo(() => getRecentDateKeys(30, todayKey), [todayKey]);
  const recent84Keys = useMemo(() => getRecentDateKeys(84, todayKey), [todayKey]);

  const weekSeries = useMemo(() => {
    return recent7Keys.map((dk) => {
      const myPct = logsByDate[dk]?.percent ?? 0;
      const partnerPct =
        hasPartner && partner && dk === partner.lastDateKey ? partner.todayPercent : 0;

      const val =
        effectiveSubject === 'self'
          ? myPct
          : effectiveSubject === 'partner'
          ? partnerPct
          : hasPartner && partner && dk === todayKey
          ? Math.round((myPct + partnerPct) / 2)
          : myPct;

      const d = parseDateKey(dk);
      return {
        dateKey: dk,
        label: d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2),
        fullLabel: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        percent: val,
      };
    });
  }, [recent7Keys, logsByDate, hasPartner, partner, effectiveSubject, todayKey]);

  const thirtyDaySeries = useMemo(() => {
    return recent30Keys.map((dk) => {
      const myPct = logsByDate[dk]?.percent ?? 0;
      const partnerPct =
        hasPartner && partner && dk === partner.lastDateKey ? partner.todayPercent : 0;

      const val =
        effectiveSubject === 'self'
          ? myPct
          : effectiveSubject === 'partner'
          ? partnerPct
          : hasPartner && partner && dk === todayKey
          ? Math.round((myPct + partnerPct) / 2)
          : myPct;

      const d = parseDateKey(dk);
      return {
        dateKey: dk,
        label: String(d.getDate()),
        fullLabel: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        percent: val,
      };
    });
  }, [recent30Keys, logsByDate, hasPartner, partner, effectiveSubject, todayKey]);

  const selfWeeklyAvg = useMemo(() => {
    const loggedVals = recent7Keys
      .map((dk) => logsByDate[dk]?.percent)
      .filter((v): v is number => v !== undefined);
    if (loggedVals.length === 0) return 0;
    return Math.round(loggedVals.reduce((a, b) => a + b, 0) / loggedVals.length);
  }, [recent7Keys, logsByDate]);

  const podHealthScore = useMemo(() => {
    if (effectiveSubject === 'partner') {
      return partner ? partner.todayPercent : 0;
    }
    const loggedWeekVals = weekSeries.filter(
      (item) => logsByDate[item.dateKey] !== undefined || (hasPartner && item.dateKey === todayKey)
    );
    if (loggedWeekVals.length === 0) return 0;
    const avg =
      loggedWeekVals.reduce((acc, item) => acc + item.percent, 0) / loggedWeekVals.length;
    return Math.max(0, Math.min(100, Math.round(avg)));
  }, [effectiveSubject, partner, weekSeries, logsByDate, hasPartner, todayKey]);

  const healthStatus =
    podHealthScore === 0
      ? 'READY'
      : podHealthScore >= 75
      ? 'THRIVING'
      : podHealthScore >= 50
      ? 'STEADY'
      : 'BUILDING';

  // 13 curved horseshoe segments
  const segments = useMemo(() => {
    const count = 13;
    const cx = 120;
    const cy = 114;
    const r = 82;
    const startDeg = -214;
    const totalDeg = 248;
    const gapDeg = 5.5;
    const segDeg = (totalDeg - gapDeg * (count - 1)) / count;

    return Array.from({ length: count }, (_, i) => {
      const a1 = ((startDeg + i * (segDeg + gapDeg)) * Math.PI) / 180;
      const a2 = ((startDeg + i * (segDeg + gapDeg) + segDeg) * Math.PI) / 180;
      const x1 = cx + Math.cos(a1) * r;
      const y1 = cy + Math.sin(a1) * r;
      const x2 = cx + Math.cos(a2) * r;
      const y2 = cy + Math.sin(a2) * r;
      return {
        i,
        d: `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
      };
    });
  }, []);

  const filledSegments = Math.round((podHealthScore / 100) * segments.length);

  const habitBreakdown = useMemo(() => {
    return habits.map((h) => {
      let sumRatio = 0;
      let count = 0;
      for (const dk of recent7Keys) {
        const log = logsByDate[dk];
        if (log) {
          const val = Number(log.entries[h.id] || 0);
          sumRatio += Math.min(1, val / Math.max(0.001, h.target));
          count += 1;
        }
      }
      const myPct = count > 0 ? Math.round((sumRatio / count) * 100) : 0;

      const partnerVal =
        hasPartner && partner && partner.lastDateKey === todayKey
          ? parseHighlightValue(partner.highlights, h.title, h.unit)
          : 0;
      const partnerPct = Math.min(
        100,
        Math.round((partnerVal / Math.max(0.001, h.target)) * 100)
      );

      const pct =
        effectiveSubject === 'self'
          ? myPct
          : effectiveSubject === 'partner'
          ? partnerPct
          : hasPartner
          ? Math.round((myPct + partnerPct) / 2)
          : myPct;

      return { habit: h, percent: pct };
    });
  }, [habits, recent7Keys, logsByDate, hasPartner, partner, todayKey, effectiveSubject]);

  const activeSeries = timeframe === '7d' ? weekSeries : thirtyDaySeries;
  const hoveredDay =
    activeSeries.find((d) => d.dateKey === hoveredDayKey) ||
    activeSeries[activeSeries.length - 1];

  const daysTogetherCount = hasPartner ? Math.max(pod?.totalDays || 0, profile.totalDays) : profile.totalDays;
  const weekCount = Math.max(1, Math.ceil(Math.max(1, daysTogetherCount) / 7));
  const formattedWeekRange = formatWeekRangeLabel(todayKey).replace(' - ', ' – ');
  const activeAccentColor = effectiveSubject === 'partner' ? palette.secondary : palette.primary;

  const weeklyReview = useMemo(() => {
    let daysHit80 = 0;
    let totalFocusMinutes = 0;
    let totalUrgesResisted = 0;
    const tagCounts: Record<string, number> = {};

    for (const dk of recent7Keys) {
      const log = logsByDate[dk];
      if (!log) continue;
      if (log.percent >= 80) daysHit80 += 1;
      totalFocusMinutes += Number(log.focusMinutes || 0);
      totalUrgesResisted += Number(log.urgeResistedCount || 0);
      for (const tag of log.blockerTags || []) {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      }
    }

    const topTag =
      Object.entries(tagCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'None logged';

    const recentNotes = [...recent7Keys]
      .reverse()
      .map((dk) => ({
        dateKey: dk,
        note: (logsByDate[dk]?.note || '').trim(),
        tags: logsByDate[dk]?.blockerTags || [],
        focusMinutes: logsByDate[dk]?.focusMinutes || 0,
      }))
      .filter((item) => item.note.length > 0 || item.tags.length > 0);

    return {
      daysHit80,
      totalFocusMinutes,
      totalUrgesResisted,
      topTag,
      recentNotes,
    };
  }, [recent7Keys, logsByDate]);

  const peakEnergy = useMemo(() => computePeakEnergyProfile(logsByDate), [logsByDate]);

  const podSprint = useMemo(() => getPodSprintStatus(pod, todayKey), [pod, todayKey]);
  const partnerFocusing = Boolean(partner && partner.focusUntilMs && partner.focusUntilMs > nowMs);
  const partnerFocusMinsLeft =
    partnerFocusing && partner?.focusUntilMs
      ? Math.max(1, Math.ceil((partner.focusUntilMs - nowMs) / 60000))
      : 0;

  const handleCreateSprint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onStartPodSprint) return;
    const res = await onStartPodSprint({
      title: sprintTitle,
      days: sprintDays,
      targetPercent: sprintTarget,
      stake: sprintStake,
    });
    if (res.ok) {
      setSprintFormOpen(false);
    }
  };

  const handleSendNudge = async (msg: string) => {
    if (!onSendPartnerNudge) return;
    setNudgeStatus(null);
    const res = await onSendPartnerNudge(msg);
    if (res.ok) {
      setNudgeText('');
      setNudgeStatus('Nudge sent to partner!');
      window.setTimeout(() => setNudgeStatus(null), 3000);
    } else {
      setNudgeStatus(res.error || 'Could not send nudge.');
    }
  };

  return (
    <div className="space-y-6 pb-4">
      {/* Top Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[28px] sm:text-3xl font-extrabold tracking-tight text-[#1A211E] dark:text-white font-display">
            Insights
          </h1>
          <p className="text-[12.5px] font-normal text-slate-400 dark:text-slate-500">
            {hasPartner && partner
              ? `${profile.displayName} + ${partner.displayName} · together ${daysTogetherCount} days`
              : `${profile.displayName} · ${profile.totalDays} active ${
                  profile.totalDays === 1 ? 'day' : 'days'
                }`}
          </p>
        </div>

        {onOpenShareCard && (
          <button
            type="button"
            onClick={onOpenShareCard}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#FAFBF9] dark:bg-[#171E1B] border border-slate-200/80 dark:border-slate-800 px-4 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-xs whitespace-nowrap shrink-0 transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" style={{ color: palette.primary }} />
            <span>Share Card</span>
          </button>
        )}
      </div>

      {/* Main Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-start">
        {/* Open Canvas Pod Health Gauge & Real 3-Column Streak Metrics */}
        <div className="lg:col-span-5 min-w-0 w-full flex flex-col items-center pt-1">
          <div className="relative flex items-center gap-1.5">
            <span className="text-[10.5px] font-bold tracking-[0.16em] uppercase text-slate-400 dark:text-slate-500 font-display">
              {effectiveSubject === 'pod'
                ? hasPartner
                  ? 'Pod Health'
                  : 'Habit Health'
                : effectiveSubject === 'self'
                ? `${profile.displayName}'s Health`
                : `${partner?.displayName || 'Partner'}'s Health`}
            </span>
            <button
              type="button"
              onClick={() => setShowHealthInfo((v) => !v)}
              aria-label="How Pod Health is calculated"
              className="inline-flex h-4 w-4 items-center justify-center rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
            >
              <Info className="w-3.5 h-3.5" />
            </button>

            {showHealthInfo && (
              <div className="absolute top-6 left-1/2 -translate-x-1/2 z-20 w-60 rounded-2xl bg-[#FAFBF9] dark:bg-[#171E1B] p-3 text-center text-[11px] text-slate-600 dark:text-slate-300 shadow-lg border border-slate-200/70 dark:border-slate-800">
                Real average of your logged goal completions across active days this week.
              </div>
            )}
          </div>

          <div className="relative w-60 h-44 mt-2 flex items-center justify-center">
            <svg viewBox="0 0 240 198" className="w-full h-full overflow-visible">
              {segments.map((seg) => (
                <path
                  key={seg.i}
                  d={seg.d}
                  fill="none"
                  stroke={
                    seg.i < filledSegments
                      ? activeAccentColor
                      : 'rgba(148, 163, 184, 0.24)'
                  }
                  strokeWidth="12.5"
                  strokeLinecap="round"
                  className="transition-colors duration-300"
                />
              ))}
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center pt-6">
              <div className="mb-1.5">
                <GreenSmileyIcon color={activeAccentColor} size={28} />
              </div>
              <span className="text-[44px] leading-none font-extrabold tracking-tight text-[#1E2522] dark:text-white font-num">
                {podHealthScore}
              </span>
              <span
                className="mt-1 text-[10.5px] font-bold tracking-[0.16em] uppercase font-display"
                style={{ color: activeAccentColor }}
              >
                {healthStatus}
              </span>
            </div>
          </div>

          {/* Real 3-Column Color-Coded Streak Strip */}
          <div className="w-full max-w-sm grid grid-cols-3 gap-2 pt-3 text-center">
            <div>
              <Star className="w-3.5 h-3.5 mx-auto text-[#F2B705] fill-[#F2B705]" />
              <div
                className="mt-1 text-[21px] leading-tight font-extrabold font-num"
                style={{ color: palette.primary }}
              >
                {profile.bestStreak}
              </div>
              <div className="text-[10px] text-slate-400 leading-none">days</div>
              <div className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400 mt-1">
                Best streak
              </div>
            </div>

            <div>
              <Users className="w-3.5 h-3.5 mx-auto text-[#D99B26]" />
              <div className="mt-1 text-[21px] leading-tight font-extrabold text-[#5546E8] dark:text-indigo-400 font-num">
                {daysTogetherCount}
              </div>
              <div className="text-[10px] text-slate-400 leading-none">total days</div>
              <div className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400 mt-1">
                {hasPartner ? 'Days together' : 'Days active'}
              </div>
            </div>

            <div>
              <Flame className="w-3.5 h-3.5 mx-auto text-[#F97316] fill-[#F97316]" />
              <div className="mt-1 text-[21px] leading-tight font-extrabold text-[#DC2626] dark:text-rose-400 font-num">
                {profile.currentStreak}
              </div>
              <div className="text-[10px] text-slate-400 leading-none">days</div>
              <div className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400 mt-1">
                Current streak
              </div>
            </div>
          </div>
        </div>

        {/* Weekly Sunrise Recap + Individual Comparison & Progress */}
        <div className="lg:col-span-7 min-w-0 w-full space-y-6">
          <section className="space-y-2.5">
            <div className="flex items-baseline justify-between px-0.5">
              <h2 className="text-[18px] font-bold text-[#1A211E] dark:text-white font-display">
                Weekly
              </h2>
              <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 font-num">
                {daysTogetherCount > 0
                  ? `${weekCount} ${weekCount === 1 ? 'week' : 'weeks'}`
                  : 'Week 1'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setRecapExpanded((v) => !v)}
              className="w-full rounded-[24px] bg-gradient-to-r from-[#F3E9CB] via-[#F7F1DD] to-[#F7F6F1] dark:from-[#2B2416] dark:via-[#221F17] dark:to-[#181E1B] px-5 py-4.5 flex items-center gap-4 text-left shadow-[0_2px_14px_rgba(15,23,42,0.03)] transition-transform active:scale-[0.99]"
            >
              <SunriseHorizonIllustration />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold tracking-[0.14em] uppercase text-slate-400 dark:text-slate-400">
                  Your Week
                </div>
                <div className="text-[19px] leading-snug font-extrabold text-[#1E2522] dark:text-white truncate font-display">
                  {formattedWeekRange}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {recapExpanded ? 'Tap to close recap' : 'Tap to open recap'}
                </div>
              </div>
            </button>

            {recapExpanded && (
              <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-5 shadow-[0_2px_14px_rgba(15,23,42,0.03)] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white font-display">
                      Completion Over Time
                    </div>
                    {hoveredDay && (
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-num">
                        {hoveredDay.fullLabel}:{' '}
                        <span className="font-bold text-slate-900 dark:text-white">
                          {hoveredDay.percent}%
                        </span>{' '}
                        goals reached
                      </div>
                    )}
                  </div>

                  <div className="inline-flex items-center gap-1 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 p-1">
                    {(
                      [
                        { id: '7d', label: '7 Days', proOnly: false },
                        { id: '30d', label: '30 Days', proOnly: true },
                        { id: 'heatmap', label: '84-Day Grid', proOnly: true },
                      ] as const
                    ).map((tab) => {
                      const locked = tab.proOnly && !isPro;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            if (locked) {
                              onRequirePro('deep-insights');
                              return;
                            }
                            setTimeframe(tab.id);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1 ${
                            timeframe === tab.id
                              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          <span>{tab.label}</span>
                          {locked && <Lock className="w-2.5 h-2.5 text-amber-500" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {timeframe === 'heatmap' ? (
                  <div>
                    <div className="grid grid-cols-12 gap-1.5">
                      {recent84Keys.map((dk) => {
                        const pct = logsByDate[dk]?.percent ?? 0;
                        const opacity =
                          pct >= 90 ? 1 : pct >= 70 ? 0.72 : pct >= 45 ? 0.42 : 0.22;
                        return (
                          <div
                            key={dk}
                            title={`${dk}: ${pct}%`}
                            className="aspect-square rounded-[5px] transition-transform hover:scale-110"
                            style={{
                              backgroundColor:
                                pct === 0
                                  ? 'rgba(148, 163, 184, 0.18)'
                                  : activeAccentColor,
                              opacity: pct === 0 ? 1 : opacity,
                            }}
                          />
                        );
                      })}
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
                      <span>12 weeks ago</span>
                      <span>Today</span>
                    </div>
                  </div>
                ) : (
                  <div className="h-40 flex items-end gap-1.5 sm:gap-2 pt-2">
                    {activeSeries.map((day) => {
                      const isActive = day.dateKey === hoveredDay?.dateKey;
                      return (
                        <button
                          key={day.dateKey}
                          type="button"
                          onMouseEnter={() => setHoveredDayKey(day.dateKey)}
                          onFocus={() => setHoveredDayKey(day.dateKey)}
                          onClick={() => setHoveredDayKey(day.dateKey)}
                          className="group min-w-0 flex-1 h-full flex flex-col items-center justify-end gap-1.5 focus:outline-none"
                          aria-label={`${day.fullLabel}: ${day.percent}%`}
                        >
                          <div className="w-full flex-1 flex items-end justify-center">
                            <div
                              className="w-full max-w-[26px] rounded-t-lg rounded-b-sm transition-all duration-300"
                              style={{
                                height: day.percent > 0 ? `${Math.max(8, day.percent)}%` : '4px',
                                backgroundColor:
                                  day.percent > 0 ? activeAccentColor : 'rgba(148, 163, 184, 0.22)',
                                opacity: day.percent === 0 ? 1 : isActive ? 1 : 0.72,
                              }}
                            />
                          </div>
                          {timeframe === '7d' ? (
                            <span
                              className={`text-[11px] font-medium font-num ${
                                isActive
                                  ? 'text-slate-900 dark:text-white font-bold'
                                  : 'text-slate-400'
                              }`}
                            >
                              {day.label}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 font-num hidden sm:inline">
                              {Number(day.label) % 5 === 0 ? day.label : ''}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Individual Section */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-3 px-0.5">
              <h2 className="text-[18px] font-bold text-[#1A211E] dark:text-white font-display">
                Individual
              </h2>
              {effectiveSubject !== 'pod' && (
                <button
                  type="button"
                  onClick={() => setSubject('pod')}
                  className="text-xs font-semibold hover:underline"
                  style={{ color: palette.primary }}
                >
                  Show Together
                </button>
              )}
            </div>

            <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] shadow-[0_2px_14px_rgba(15,23,42,0.03)] grid grid-cols-2 divide-x divide-slate-200/60 dark:divide-slate-800 overflow-hidden">
              <button
                type="button"
                onClick={() => setSubject((s) => (s === 'self' ? 'pod' : 'self'))}
                className={`min-w-0 p-3.5 sm:p-4 text-left transition-colors ${
                  effectiveSubject === 'self'
                    ? 'bg-emerald-50/60 dark:bg-emerald-950/20'
                    : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="inline-flex items-center gap-2 min-w-0 text-sm font-bold text-slate-900 dark:text-white font-display">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: palette.primary }}
                    />
                    <span className="truncate">{profile.displayName}</span>
                  </span>
                  <span
                    className="text-sm font-extrabold font-num shrink-0"
                    style={{ color: palette.primary }}
                  >
                    {selfWeeklyAvg}%
                  </span>
                </div>
                <div className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500 font-num truncate">
                  7-day avg · {profile.currentStreak}d streak
                </div>
              </button>

              {hasPartner && partner ? (
                <button
                  type="button"
                  onClick={() => setSubject((s) => (s === 'partner' ? 'pod' : 'partner'))}
                  className={`min-w-0 p-3.5 sm:p-4 text-left transition-colors ${
                    effectiveSubject === 'partner'
                      ? 'bg-cyan-50/60 dark:bg-cyan-950/20'
                      : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="inline-flex items-center gap-2 min-w-0 text-sm font-bold text-slate-900 dark:text-white font-display">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: palette.secondary }}
                      />
                      <span className="truncate">{partner.displayName}</span>
                    </span>
                    <span
                      className="text-sm font-extrabold font-num shrink-0"
                      style={{ color: palette.secondary }}
                    >
                      {partner.todayPercent}%
                    </span>
                  </div>
                  <div className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500 font-num truncate">
                    Today · {partner.currentStreak}d streak
                  </div>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onPairUpClick}
                  className="min-w-0 p-3.5 sm:p-4 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="inline-flex items-center gap-2 min-w-0 text-sm font-bold text-slate-400 dark:text-slate-500 font-display">
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white"
                        style={{ backgroundColor: palette.primary }}
                      >
                        <Plus className="w-3 h-3" />
                      </span>
                      <span className="truncate">Your partner</span>
                    </span>
                  </div>
                  <div className="mt-1.5 text-[11px] font-semibold truncate" style={{ color: palette.primary }}>
                    Tap to pair up
                  </div>
                </button>
              )}
            </div>

            {/* Vertical Pill Progress Capsules matching reference visual */}
            <div className="rounded-[26px] bg-[#EEF2EF]/90 dark:bg-[#171E1B] border border-white/75 dark:border-slate-800/80 p-3.5 sm:p-5 shadow-[0_2px_14px_rgba(15,23,42,0.03)]">
              {(() => {
                const maxCapsules = 5;
                const peopleCount = hasPartner && partner ? 2 : 1;
                const habitSlots = Math.max(0, maxCapsules - peopleCount);

                type CapsuleEntry = {
                  key: string;
                  label: string;
                  percent: number;
                  color: string;
                  isSelected?: boolean;
                  onClick?: () => void;
                  avatarInitial?: string;
                  habitIcon?: HabitGoal['icon'];
                };

                const capsules: CapsuleEntry[] = [
                  {
                    key: 'self',
                    label: profile.displayName || 'You',
                    percent: selfWeeklyAvg,
                    color: palette.primary,
                    isSelected: effectiveSubject === 'self',
                    onClick: () => setSubject((s) => (s === 'self' ? 'pod' : 'self')),
                    avatarInitial: (profile.displayName || 'Y').charAt(0).toUpperCase(),
                  },
                  ...(hasPartner && partner
                    ? [
                        {
                          key: 'partner',
                          label: partner.displayName,
                          percent: partner.todayPercent,
                          color: palette.secondary,
                          isSelected: effectiveSubject === 'partner',
                          onClick: () =>
                            setSubject((s) => (s === 'partner' ? 'pod' : 'partner')),
                          avatarInitial: partner.displayName.charAt(0).toUpperCase(),
                        },
                      ]
                    : []),
                  ...habitBreakdown.slice(0, habitSlots).map(({ habit, percent }, idx) => ({
                    key: habit.id,
                    label: habit.title,
                    percent,
                    color:
                      effectiveSubject === 'partner'
                        ? palette.secondary
                        : idx % 2 === 1 && !hasPartner
                        ? palette.secondary
                        : palette.primary,
                    habitIcon: habit.icon,
                  })),
                ];

                return (
                  <div
                    className="grid items-end gap-2 sm:gap-3.5 max-w-md mx-auto sm:max-w-none"
                    style={{
                      gridTemplateColumns: `repeat(${capsules.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {capsules.map((item) => {
                      const pct = Math.max(0, Math.min(100, Math.round(item.percent)));
                      const fillPct =
                        pct > 0 ? Math.max(48, Math.min(100, 38 + pct * 0.62)) : 0;
                      const Wrapper = item.onClick ? 'button' : 'div';

                      return (
                        <Wrapper
                          key={item.key}
                          {...(item.onClick
                            ? {
                                type: 'button' as const,
                                onClick: item.onClick,
                                'aria-pressed': item.isSelected,
                              }
                            : {})}
                          className={`group flex flex-col items-center gap-2 min-w-0 w-full ${
                            item.onClick ? 'cursor-pointer focus:outline-none' : ''
                          }`}
                        >
                          <div
                            className={`relative h-[176px] sm:h-[210px] w-full max-w-[48px] sm:max-w-[60px] mx-auto rounded-full bg-white dark:bg-[#101614] overflow-hidden shadow-[inset_0_1px_3px_rgba(15,23,42,0.04)] transition-transform ${
                              item.onClick ? 'group-hover:-translate-y-0.5' : ''
                            } ${
                              item.isSelected
                                ? 'ring-2 ring-slate-900 dark:ring-white ring-offset-2 ring-offset-[#EEF2EF] dark:ring-offset-[#171E1B]'
                                : ''
                            }`}
                          >
                            {pct > 0 ? (
                              <div
                                className="absolute inset-x-0 bottom-0 rounded-full transition-all duration-500 flex flex-col items-center justify-end pb-1 sm:pb-1.5"
                                style={{
                                  height: `${fillPct}%`,
                                  backgroundColor: item.color,
                                }}
                              >
                                <div className="flex-1 flex items-center justify-center min-h-[32px]">
                                  <span className="-rotate-90 whitespace-nowrap text-[11px] sm:text-[13px] font-bold text-white font-num tracking-tight">
                                    {pct} %
                                  </span>
                                </div>
                                <span
                                  className="flex h-[36px] w-[36px] sm:h-[46px] sm:w-[46px] shrink-0 items-center justify-center rounded-full border-2 border-white dark:border-slate-900 text-[11px] sm:text-xs font-extrabold text-white shadow-xs font-display"
                                  style={{ backgroundColor: 'rgba(15, 23, 42, 0.22)' }}
                                >
                                  {item.habitIcon ? (
                                    <HabitIconBadge icon={item.habitIcon} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                  ) : (
                                    item.avatarInitial
                                  )}
                                </span>
                              </div>
                            ) : (
                              <div className="absolute inset-x-0 bottom-0 h-[88px] sm:h-[100px] flex flex-col items-center justify-end pb-1 sm:pb-1.5">
                                <div className="flex-1 flex items-center justify-center min-h-[32px]">
                                  <span className="-rotate-90 whitespace-nowrap text-[11px] sm:text-[12px] font-bold text-slate-400 dark:text-slate-500 font-num">
                                    0 %
                                  </span>
                                </div>
                                <span
                                  className="flex h-[36px] w-[36px] sm:h-[46px] sm:w-[46px] shrink-0 items-center justify-center rounded-full border-2 border-white dark:border-slate-800 text-[11px] sm:text-xs font-extrabold text-slate-600 dark:text-slate-200 bg-[#EEF2EF] dark:bg-slate-800 font-display"
                                >
                                  {item.habitIcon ? (
                                    <HabitIconBadge icon={item.habitIcon} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                  ) : (
                                    item.avatarInitial
                                  )}
                                </span>
                              </div>
                            )}
                          </div>

                          <span
                            className={`w-full text-[10.5px] sm:text-[11px] font-semibold truncate text-center ${
                              item.isSelected
                                ? 'text-slate-900 dark:text-white font-bold'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {item.label}
                          </span>
                        </Wrapper>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            {/* Real Per-Habit 7-Day Breakdown */}
            <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-5 shadow-[0_2px_14px_rgba(15,23,42,0.03)]">
              {habitBreakdown.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-2">
                  Add a productivity goal to see your 7-day breakdown.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-7 gap-y-4">
                  {habitBreakdown.map(({ habit, percent }) => (
                    <div key={habit.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-medium">
                        <span className="inline-flex items-center gap-2 text-slate-800 dark:text-slate-200">
                          <HabitIconBadge
                            icon={habit.icon}
                            className="w-3.5 h-3.5 text-slate-500"
                          />
                          <span className="font-semibold">{habit.title}</span>
                        </span>
                        <span className="font-num font-bold text-slate-900 dark:text-white">
                          {percent}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#E9EEEC] dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${percent}%`,
                            backgroundColor: activeAccentColor,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Weekly Sprint Review & Streak Freeze */}
          <section className="space-y-2.5">
            <div className="flex items-baseline justify-between px-0.5">
              <h2 className="text-[18px] font-bold text-[#1A211E] dark:text-white font-display">
                Weekly Sprint Review
              </h2>
              <span className="text-xs text-slate-400 font-num inline-flex items-center gap-1">
                <Snowflake className="w-3.5 h-3.5 text-sky-500" />
                <span>{streakFreezes} freeze{streakFreezes === 1 ? '' : 's'}</span>
              </span>
            </div>

            <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-5 shadow-[0_2px_14px_rgba(15,23,42,0.03)] space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="rounded-2xl bg-[#EEF2EF] dark:bg-slate-900/80 p-3">
                  <div className="text-lg font-extrabold text-slate-900 dark:text-white font-num">
                    {weeklyReview.daysHit80}/7
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Days &ge;80%
                  </div>
                </div>
                <div className="rounded-2xl bg-[#EEF2EF] dark:bg-slate-900/80 p-3">
                  <div className="text-lg font-extrabold text-slate-900 dark:text-white font-num inline-flex items-center justify-center gap-1">
                    <Timer className="w-4 h-4 text-emerald-500" />
                    <span>{weeklyReview.totalFocusMinutes}m</span>
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Deep Work
                  </div>
                </div>
                <div className="rounded-2xl bg-[#EEF2EF] dark:bg-slate-900/80 p-3">
                  <div className="text-lg font-extrabold text-slate-900 dark:text-white font-num inline-flex items-center justify-center gap-1">
                    <ShieldCheck className="w-4 h-4 text-amber-500" />
                    <span>{weeklyReview.totalUrgesResisted}</span>
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Urges Resisted
                  </div>
                </div>
                <div className="rounded-2xl bg-[#EEF2EF] dark:bg-slate-900/80 p-3">
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate pt-0.5">
                    {weeklyReview.topTag}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                    Top Tag
                  </div>
                </div>
              </div>

              {canFreezeYesterday && onApplyFreeze && (
                <div className="rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-800/60 px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Snowflake className="w-4 h-4 text-sky-500 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-sky-900 dark:text-sky-200">
                        Missed yesterday?
                      </div>
                      <div className="text-[11px] text-sky-700/80 dark:text-sky-300/80 truncate">
                        Apply 1 Streak Freeze to keep your streak continuous.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onApplyFreeze()}
                    className="h-9 px-3.5 rounded-xl bg-sky-600 text-white text-xs font-bold whitespace-nowrap shrink-0 hover:bg-sky-700 transition-colors"
                  >
                    Protect Streak
                  </button>
                </div>
              )}

              {/* Recent Daily Check-In Notes */}
              <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Recent Check-In Notes &amp; Blockers</span>
                </div>
                {weeklyReview.recentNotes.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Log a quick note or blocker tag inside Quick Check-In to spot focus patterns.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {weeklyReview.recentNotes.map((entry) => (
                      <div
                        key={entry.dateKey}
                        className="rounded-2xl bg-[#EEF2EF]/75 dark:bg-slate-900/60 px-3.5 py-2.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 font-num">
                          <span className="font-semibold text-slate-600 dark:text-slate-300">
                            {formatShortDisplayDate(entry.dateKey)}
                          </span>
                          {entry.focusMinutes > 0 && <span>{entry.focusMinutes}m focused</span>}
                        </div>
                        {entry.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {entry.tags.map((t) => (
                              <span
                                key={`${entry.dateKey}-${t}`}
                                className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 px-2 py-0.5 rounded-md"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                        {entry.note && (
                          <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                            {entry.note}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Peak Focus Energy Finder & Daily Mystery Quest */}
          <section className="space-y-2.5">
            <div className="flex items-baseline justify-between px-0.5">
              <h2 className="text-[18px] font-bold text-[#1A211E] dark:text-white font-display">
                Peak Focus Energy
              </h2>
              <span className="text-xs text-slate-400 font-num">
                {peakEnergy.peakBand
                  ? `Best window: ${peakEnergy.peakBand.windowText}`
                  : 'Log check-ins to reveal'}
              </span>
            </div>

            <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-5 shadow-[0_2px_14px_rgba(15,23,42,0.03)] space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: palette.softPrimary, color: palette.primary }}
                  >
                    <Sun className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {peakEnergy.peakBand
                        ? `Peak Window: ${peakEnergy.peakBand.label} (${peakEnergy.peakBand.windowText})`
                        : 'Discover Your Peak Focus Hour'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-num">
                      {peakEnergy.totalCheckIns > 0
                        ? `Calculated from ${peakEnergy.totalCheckIns} timed completions`
                        : 'Each goal completion or Focus Studio finish maps your energy curve'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="relative">
                <div
                  className={`grid grid-cols-4 gap-2.5 pt-1 ${
                    !isPro ? 'blur-[3px] opacity-60 select-none pointer-events-none' : ''
                  }`}
                >
                  {peakEnergy.bands.map((band) => {
                    const isPeak = peakEnergy.peakBand?.id === band.id && band.count > 0;
                    return (
                      <div key={band.id} className="space-y-1.5 min-w-0">
                        <div className="h-16 rounded-xl bg-[#EEF2EF] dark:bg-slate-900/80 p-1.5 flex items-end justify-center">
                          <div
                            className="w-full rounded-lg transition-all duration-300"
                            style={{
                              height:
                                band.count > 0 ? `${Math.max(18, Math.round(band.ratio * 100))}%` : '8%',
                              backgroundColor: isPeak
                                ? palette.primary
                                : band.count > 0
                                ? palette.secondary
                                : 'rgba(148, 163, 184, 0.25)',
                            }}
                          />
                        </div>
                        <div className="text-center">
                          <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate">
                            {band.label}
                          </div>
                          <div className="text-[10px] text-slate-400 font-num">{band.count} hits</div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {!isPro && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRequirePro('deep-insights')}
                      className="h-10 px-4 rounded-full text-xs font-bold text-white shadow-md inline-flex items-center gap-1.5 hover:opacity-95 whitespace-nowrap"
                      style={{ backgroundColor: palette.primary }}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Unlock Peak Energy Window</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Shared Pod Sprint, Co-Focus & Partner Nudges */}
          {hasPartner && partner && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <h2 className="text-[18px] font-bold text-[#1A211E] dark:text-white font-display">
                  Shared Sprint, Co-Focus &amp; Nudges
                </h2>
                {onStartPodSprint && (
                  <button
                    type="button"
                    onClick={() => setSprintFormOpen((v) => !v)}
                    className="text-xs font-bold hover:underline"
                    style={{ color: palette.primary }}
                  >
                    {podSprint ? 'New Sprint' : 'Start Shared Sprint'}
                  </button>
                )}
              </div>

              <div className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-5 shadow-[0_2px_14px_rgba(15,23,42,0.03)] space-y-4">
                {partnerFocusing && (
                  <div className="rounded-2xl bg-[#EEF2EF] dark:bg-slate-900/80 p-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: palette.secondary }}
                      >
                        <Users className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {partner.displayName} is focusing now
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-num">
                          {partner.focusLabel || 'Deep Work'} · {partnerFocusMinsLeft}m remaining
                        </div>
                      </div>
                    </div>
                    {onJoinCoFocus && (
                      <button
                        type="button"
                        onClick={() => onJoinCoFocus(partner.focusLabel || 'Co-Focus Sprint', partnerFocusMinsLeft)}
                        className="h-9 px-3 rounded-xl text-xs font-bold text-white whitespace-nowrap shrink-0"
                        style={{ backgroundColor: palette.secondary }}
                      >
                        Join Focus
                      </button>
                    )}
                  </div>
                )}

                {podSprint ? (
                  <div className="rounded-2xl bg-[#EEF2EF] dark:bg-slate-900/80 p-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: palette.primary }}
                      >
                        <Target className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {podSprint.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-num truncate">
                          Day {podSprint.dayNumber}/{podSprint.totalDays} · Target{' '}
                          {podSprint.targetPercent}% daily
                          {pod?.sprintStake ? ` · Stake: ${pod.sprintStake}` : ''}
                        </div>
                      </div>
                    </div>
                    <span
                      className="inline-flex items-center gap-1 text-xs font-extrabold font-num shrink-0"
                      style={{ color: palette.primary }}
                    >
                      {pod?.sprintStake && <Trophy className="w-3.5 h-3.5 text-amber-500" />}
                      <span>{podSprint.daysLeft}d left</span>
                    </span>
                  </div>
                ) : (
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Launch a shared sprint with {partner.displayName} and add an optional friendly stake to lock in commitment.
                  </div>
                )}

                {sprintFormOpen && (
                  <form onSubmit={handleCreateSprint} className="space-y-2.5 pt-1">
                    <input
                      type="text"
                      maxLength={48}
                      value={sprintTitle}
                      onChange={(e) => setSprintTitle(e.target.value)}
                      placeholder="Sprint title (e.g. 10-Day Deep Work)"
                      className="w-full h-10 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="number"
                        min={1}
                        max={90}
                        value={sprintDays}
                        onChange={(e) => setSprintDays(Number(e.target.value) || 10)}
                        aria-label="Sprint length in days"
                        className="h-10 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3 text-xs font-bold text-slate-900 dark:text-white font-num focus:outline-none"
                      />
                      <input
                        type="number"
                        min={50}
                        max={100}
                        value={sprintTarget}
                        onChange={(e) => setSprintTarget(Number(e.target.value) || 80)}
                        aria-label="Daily target percent"
                        className="h-10 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3 text-xs font-bold text-slate-900 dark:text-white font-num focus:outline-none"
                      />
                    </div>
                    <div className="relative">
                      <input
                        type="text"
                        maxLength={48}
                        readOnly={!isPro}
                        value={sprintStake}
                        onClick={() => {
                          if (!isPro) onRequirePro('sprint-wager');
                        }}
                        onChange={(e) => {
                          if (!isPro) {
                            onRequirePro('sprint-wager');
                            return;
                          }
                          setSprintStake(e.target.value);
                        }}
                        placeholder={
                          isPro
                            ? 'Friendly wager/stake (optional, e.g. Loser buys coffee)'
                            : 'Friendly wager / stake (Pro feature)'
                        }
                        className="w-full h-10 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3 pr-9 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                      />
                      {!isPro && (
                        <Lock className="w-3.5 h-3.5 text-amber-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      )}
                    </div>
                    <button
                      type="submit"
                      className="w-full h-10 rounded-xl text-xs font-bold text-white"
                      style={{ backgroundColor: palette.primary }}
                    >
                      Launch Shared Sprint
                    </button>
                  </form>
                )}

                {onSendPartnerNudge && (
                  <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 space-y-2.5">
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Quick Reaction Pulses &amp; Nudges for {partner.displayName}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {PARTNER_REACTION_PULSES.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => void handleSendNudge(preset)}
                          className="h-8 px-2.5 rounded-xl bg-[#EEF2EF] dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={80}
                        value={nudgeText}
                        onChange={(e) => setNudgeText(e.target.value)}
                        placeholder={`Message ${partner.displayName}…`}
                        className="flex-1 h-10 rounded-xl bg-[#E9EEEC] dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSendNudge(nudgeText)}
                        aria-label="Send partner nudge"
                        className="h-10 px-3.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 shrink-0"
                        style={{ backgroundColor: palette.secondary }}
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Nudge</span>
                      </button>
                    </div>
                    {nudgeStatus && (
                      <p className="text-[11px] font-semibold" style={{ color: palette.primary }}>
                        {nudgeStatus}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
