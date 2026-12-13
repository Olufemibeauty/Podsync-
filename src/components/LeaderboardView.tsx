import React, { useMemo } from 'react';
import { User } from 'firebase/auth';
import {
  Award,
  Crown,
  EyeOff,
  Flame,
  Globe,
  LogIn,
  Medal,
  Target,
  Trophy,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
import { LEAGUE_META, useGlobalLeague } from '../hooks/useGlobalLeague';
import {
  BADGE_CATALOG,
  computeLevelFromXp,
  getEffectiveHabitTarget,
  getRecentDateKeys,
  isHabitRestDay,
} from '../lib/gamification';
import {
  DailyLog,
  HabitGoal,
  PodInfo,
  PodMemberSummary,
  RingPalette,
  UserProfile,
} from '../types/habit';

interface LeaderboardViewProps {
  user: User | null;
  profile: UserProfile;
  pod: PodInfo | null;
  partner: PodMemberSummary | null;
  hasPartner: boolean;
  habits: HabitGoal[];
  logsByDate: Record<string, DailyLog>;
  todayFullLog: DailyLog;
  todayKey: string;
  palette: RingPalette;
  onSignIn: () => void;
  onOpenPairing: () => void;
  onOpenCommunity: () => void;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  user,
  profile,
  pod,
  partner,
  hasPartner,
  habits,
  logsByDate,
  todayFullLog,
  todayKey,
  palette,
  onSignIn,
  onOpenPairing,
  onOpenCommunity,
}) => {
  const {
    standings,
    loading: leagueLoading,
    optedOut,
    weekKey,
    weeklyXp,
    weeklyFocusMinutes,
    myLeagueTier,
    leaveGlobalLeague,
    joinGlobalLeague,
  } = useGlobalLeague(user, profile, logsByDate, todayKey);

  const levelInfo = computeLevelFromXp(profile.xp);
  const weekKeys = useMemo(() => getRecentDateKeys(7, todayKey), [todayKey]);

  const weeklyAvgPercent = useMemo(() => {
    if (weekKeys.length === 0) return 0;
    const sum = weekKeys.reduce((acc, dk) => acc + Number(logsByDate[dk]?.percent || 0), 0);
    return Math.round(sum / weekKeys.length);
  }, [weekKeys, logsByDate]);

  const activeWeeklyStandings = useMemo(
    () => standings.filter((s) => s.weekKey === weekKey),
    [standings, weekKey]
  );

  const myLeagueMeta = LEAGUE_META[myLeagueTier];
  const nextTierXp =
    myLeagueTier === 'bronze'
      ? 150
      : myLeagueTier === 'silver'
      ? 400
      : myLeagueTier === 'gold'
      ? 800
      : myLeagueTier === 'platinum'
      ? 1400
      : null;

  const podRows = useMemo(() => {
    const me = {
      uid: profile.uid,
      name: `${profile.displayName} (You)`,
      todayPercent: todayFullLog.percent || 0,
      completedCount: todayFullLog.completedCount || 0,
      totalGoals: todayFullLog.totalGoals || habits.length,
      streak: profile.currentStreak,
      isMe: true,
    };

    if (!hasPartner || !partner) {
      return [me];
    }

    const mate = {
      uid: partner.uid,
      name: partner.displayName,
      todayPercent: partner.todayPercent || 0,
      completedCount: partner.completedCount || 0,
      totalGoals: partner.totalGoals || 0,
      streak: partner.currentStreak || 0,
      isMe: false,
    };

    return [me, mate].sort((a, b) => {
      if (b.todayPercent !== a.todayPercent) return b.todayPercent - a.todayPercent;
      if (b.streak !== a.streak) return b.streak - a.streak;
      return b.completedCount - a.completedCount;
    });
  }, [profile, todayFullLog, habits.length, hasPartner, partner]);

  const habitRankings = useMemo(() => {
    return habits
      .map((habit) => {
        let scheduledDays = 0;
        let hitDays = 0;
        for (const dk of weekKeys) {
          if (isHabitRestDay(habit, dk)) continue;
          scheduledDays += 1;
          const log = logsByDate[dk];
          const val = Number(log?.entries?.[habit.id] || 0);
          const target = getEffectiveHabitTarget(habit, Boolean(log?.lowBatteryMode));
          if (val >= target) {
            hitDays += 1;
          }
        }
        const rate = scheduledDays > 0 ? Math.round((hitDays / scheduledDays) * 100) : 0;
        return {
          habit,
          hitDays,
          scheduledDays,
          rate,
        };
      })
      .sort((a, b) => b.rate - a.rate || b.hitDays - a.hitDays);
  }, [habits, weekKeys, logsByDate]);

  const unlockedSet = useMemo(
    () => new Set(profile.unlockedBadges || []),
    [profile.unlockedBadges]
  );

  return (
    <div className="space-y-4 sm:space-y-5 min-w-0">
      {/* Header Summary */}
      <section className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 sm:p-5 shadow-[0_2px_14px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Global Weekly Leagues · Milestones
            </div>
            <h2 className="mt-0.5 text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Leaderboard
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-num">
              Level {levelInfo.level} {levelInfo.title} · {profile.xp} XP · {weeklyAvgPercent}% 7-day avg
            </p>
          </div>

          <button
            type="button"
            onClick={hasPartner ? onOpenCommunity : onOpenPairing}
            className="h-10 px-3.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            style={{ backgroundColor: palette.primary }}
          >
            {hasPartner ? <Users className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
            <span>{hasPartner ? 'Community' : 'Pair Partner'}</span>
          </button>
        </div>

        {/* XP & Streak Quick Strip */}
        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-2xl bg-[#EEF2EF]/80 dark:bg-slate-900/70 p-3 min-w-0">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
              Current Streak
            </div>
            <div className="mt-1 text-lg sm:text-xl font-bold text-slate-900 dark:text-white font-num">
              {profile.currentStreak}d
            </div>
          </div>
          <div className="rounded-2xl bg-[#EEF2EF]/80 dark:bg-slate-900/70 p-3 min-w-0">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
              Best Streak
            </div>
            <div className="mt-1 text-lg sm:text-xl font-bold text-slate-900 dark:text-white font-num">
              {profile.bestStreak}d
            </div>
          </div>
          <div className="rounded-2xl bg-[#EEF2EF]/80 dark:bg-slate-900/70 p-3 min-w-0">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
              Weekly Focus
            </div>
            <div className="mt-1 text-lg sm:text-xl font-bold text-slate-900 dark:text-white font-num">
              {weeklyFocusMinutes}m
            </div>
          </div>
        </div>
      </section>

      {/* Global Weekly League Standings */}
      <section className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 sm:p-5 space-y-3.5 shadow-[0_2px_14px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Globe className="w-4 h-4" style={{ color: palette.primary }} />
              <span>Global Weekly League</span>
            </h3>
            <div className="mt-0.5 text-[11px] font-num text-slate-500 dark:text-slate-400">
              Week {weekKey} · Your Division:{' '}
              <span className="font-bold" style={{ color: myLeagueMeta.color }}>
                {myLeagueMeta.label}
              </span>{' '}
              ({weeklyXp} XP{nextTierXp ? ` / ${nextTierXp} next` : ' · Top Tier'})
            </div>
          </div>

          {user && (
            <button
              type="button"
              onClick={() => (optedOut ? joinGlobalLeague() : void leaveGlobalLeague())}
              className="h-8 px-2.5 rounded-xl bg-[#EEF2EF] dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <EyeOff className="w-3 h-3" />
              <span>{optedOut ? 'Rejoin League' : 'Hide Me'}</span>
            </button>
          )}
        </div>

        {!user ? (
          <div className="rounded-2xl bg-[#EEF2EF]/80 dark:bg-slate-900/70 p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Sign in with Google to enter this week&apos;s Global League and compare weekly XP and focus minutes.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="h-9 px-3.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0"
              style={{ backgroundColor: palette.primary }}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in</span>
            </button>
          </div>
        ) : leagueLoading && activeWeeklyStandings.length === 0 ? (
          <div className="space-y-2 animate-pulse">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-12 rounded-2xl bg-[#EEF2EF]/80 dark:bg-slate-900/70"
              />
            ))}
          </div>
        ) : activeWeeklyStandings.length === 0 ? (
          <div className="rounded-2xl bg-[#EEF2EF]/70 dark:bg-slate-900/60 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
            {optedOut
              ? 'You are hidden from Global Weekly Leagues. Tap "Rejoin League" above anytime to compete.'
              : 'Log a habit or complete a focus session today to claim the #1 spot this week.'}
          </div>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto pr-0.5">
            {activeWeeklyStandings.map((row, idx) => {
              const isMe = row.uid === user.uid;
              const tierInfo = LEAGUE_META[row.leagueTier] || LEAGUE_META.bronze;
              return (
                <div
                  key={row.uid}
                  className={`rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                    isMe
                      ? 'bg-[#EEF2EF] dark:bg-slate-800/90 ring-1 ring-emerald-500/35'
                      : 'bg-[#EEF2EF]/65 dark:bg-slate-900/65'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold font-num text-white"
                      style={{
                        backgroundColor:
                          idx === 0
                            ? '#D97706'
                            : idx === 1
                            ? '#64748B'
                            : idx === 2
                            ? '#B45309'
                            : palette.secondary,
                      }}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                        {row.displayName}
                        {isMe ? ' (You)' : ''}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-num truncate">
                        <span className="font-semibold" style={{ color: tierInfo.color }}>
                          {tierInfo.label.replace(' League', '')}
                        </span>{' '}
                        · Lv.{row.level} · {row.currentStreak}d streak · {row.weeklyFocusMinutes}m
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className="text-sm font-extrabold font-num"
                      style={{ color: isMe ? palette.primary : palette.secondary }}
                    >
                      {row.weeklyXp.toLocaleString()} XP
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Pod Standings */}
      <section className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 sm:p-5 space-y-3.5 shadow-[0_2px_14px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Crown className="w-4 h-4 text-amber-500" />
            <span>{pod ? `${pod.name} Standings` : 'Today’s Standings'}</span>
          </h3>
          <span className="text-[11px] font-semibold text-slate-400 font-num">
            {hasPartner ? 'Live Pod Sync' : 'Solo Mode'}
          </span>
        </div>

        <div className="space-y-2.5">
          {podRows.map((row, idx) => (
            <div
              key={row.uid}
              className="rounded-2xl bg-[#EEF2EF]/80 dark:bg-slate-900/70 p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold font-num text-white"
                    style={{
                      backgroundColor: idx === 0 ? palette.primary : palette.secondary,
                    }}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                      {row.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-num">
                      {row.completedCount}/{row.totalGoals} goals · {row.streak}d streak
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className="text-base font-bold font-num"
                    style={{ color: row.isMe ? palette.primary : palette.secondary }}
                  >
                    {row.todayPercent}%
                  </div>
                </div>
              </div>

              <div className="h-2 w-full rounded-full bg-white dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, row.todayPercent)}%`,
                    backgroundColor: row.isMe ? palette.primary : palette.secondary,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Top Habits This Week */}
      <section className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 sm:p-5 space-y-3.5 shadow-[0_2px_14px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Medal className="w-4 h-4" style={{ color: palette.primary }} />
            <span>Habit Consistency (7 Days)</span>
          </h3>
          <span className="text-[11px] font-semibold text-slate-400 font-num">
            {habits.length} active
          </span>
        </div>

        {habitRankings.length === 0 ? (
          <div className="rounded-2xl bg-[#EEF2EF]/60 dark:bg-slate-900/50 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
            Create your first goal to rank weekly consistency across habits.
          </div>
        ) : (
          <div className="space-y-2">
            {habitRankings.map((item, idx) => (
              <div
                key={item.habit.id}
                className="rounded-2xl bg-[#EEF2EF]/75 dark:bg-slate-900/70 px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xs font-bold text-slate-400 font-num w-5 shrink-0">
                    {idx + 1}.
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                      {item.habit.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-num">
                      {item.hitDays}/{item.scheduledDays} scheduled days · {item.habit.category || 'General'}
                    </div>
                  </div>
                </div>
                <span
                  className="text-xs font-bold font-num shrink-0"
                  style={{ color: item.rate >= 75 ? palette.primary : palette.secondary }}
                >
                  {item.rate}%
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* XP & Badge Ladder */}
      <section className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 sm:p-5 space-y-3.5 shadow-[0_2px_14px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" />
            <span>Milestone Ladder</span>
          </h3>
          <span className="text-[11px] font-semibold text-slate-400 font-num">
            {levelInfo.currentLevelXp}/{levelInfo.nextLevelXp} XP to Lv.{levelInfo.level + 1}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {BADGE_CATALOG.map((badge) => {
            const unlocked = unlockedSet.has(badge.id);
            return (
              <div
                key={badge.id}
                className={`rounded-2xl p-3 flex items-start gap-3 transition-opacity ${
                  unlocked
                    ? 'bg-[#EEF2EF] dark:bg-slate-800/90'
                    : 'bg-[#EEF2EF]/50 dark:bg-slate-900/50 opacity-70'
                }`}
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: unlocked ? palette.softPrimary : 'rgba(148,163,184,0.16)',
                    color: unlocked ? palette.primary : '#94A3B8',
                  }}
                >
                  {badge.icon === 'flame' ? (
                    <Flame className="w-4 h-4" />
                  ) : badge.icon === 'target' ? (
                    <Target className="w-4 h-4" />
                  ) : badge.icon === 'zap' ? (
                    <Zap className="w-4 h-4" />
                  ) : (
                    <Award className="w-4 h-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {badge.title}
                    </span>
                    <span className="text-[10px] font-bold font-num text-amber-600 dark:text-amber-400 shrink-0">
                      +{badge.xpBonus} XP
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {badge.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
