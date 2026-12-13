import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { computeLevelFromXp, getRecentDateKeys } from '../lib/gamification';
import {
  DailyLog,
  GlobalStanding,
  LeagueTier,
  UserProfile,
  VALIDATION_LIMITS,
} from '../types/habit';

const LEAGUE_OPT_OUT_KEY = 'podsync_global_league_opt_out_v1';

export function getIsoWeekKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function computeLeagueTier(weeklyXp: number): LeagueTier {
  if (weeklyXp >= 1400) return 'obsidian';
  if (weeklyXp >= 800) return 'platinum';
  if (weeklyXp >= 400) return 'gold';
  if (weeklyXp >= 150) return 'silver';
  return 'bronze';
}

export const LEAGUE_META: Record<
  LeagueTier,
  { label: string; color: string; bg: string; minXp: number }
> = {
  bronze: {
    label: 'Bronze League',
    color: '#B45309',
    bg: 'rgba(180, 83, 9, 0.12)',
    minXp: 0,
  },
  silver: {
    label: 'Silver League',
    color: '#475569',
    bg: 'rgba(100, 116, 139, 0.14)',
    minXp: 150,
  },
  gold: {
    label: 'Gold League',
    color: '#D97706',
    bg: 'rgba(245, 158, 11, 0.14)',
    minXp: 400,
  },
  platinum: {
    label: 'Platinum League',
    color: '#0284C7',
    bg: 'rgba(14, 165, 233, 0.14)',
    minXp: 800,
  },
  obsidian: {
    label: 'Obsidian League',
    color: '#7C3AED',
    bg: 'rgba(124, 58, 237, 0.14)',
    minXp: 1400,
  },
};

export function useGlobalLeague(
  user: User | null,
  profile: UserProfile,
  logsByDate: Record<string, DailyLog>,
  todayKey: string
) {
  const [standings, setStandings] = useState<GlobalStanding[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(user));
  const [optedOut, setOptedOut] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LEAGUE_OPT_OUT_KEY) === '1';
    } catch {
      return false;
    }
  });
  const lastSyncedSigRef = useRef<string>('');

  const weekKey = useMemo(() => getIsoWeekKey(todayKey), [todayKey]);

  // Sum weekly XP & weekly focus minutes from recent 7 days matching current ISO week
  const { weeklyXp, weeklyFocusMinutes } = useMemo(() => {
    const recent = getRecentDateKeys(7, todayKey);
    let xpSum = 0;
    let focusSum = 0;
    for (const dk of recent) {
      if (getIsoWeekKey(dk) !== weekKey) continue;
      const log = logsByDate[dk];
      if (!log) continue;
      xpSum += Math.max(0, Number(log.xpEarned || 0));
      focusSum += Math.max(0, Number(log.focusMinutes || 0));
    }
    return {
      weeklyXp: Math.min(1000000, xpSum),
      weeklyFocusMinutes: Math.min(10080, focusSum),
    };
  }, [logsByDate, todayKey, weekKey]);

  const myLeagueTier = useMemo(() => computeLeagueTier(weeklyXp), [weeklyXp]);

  // Listen to top 50 Global Weekly League standings
  useEffect(() => {
    if (!user) {
      setStandings([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, 'globalStandings'),
      orderBy('weeklyXp', 'desc'),
      limit(50)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: GlobalStanding[] = snap.docs.map((d) => {
          const data = d.data();
          const tier =
            data.leagueTier === 'silver' ||
            data.leagueTier === 'gold' ||
            data.leagueTier === 'platinum' ||
            data.leagueTier === 'obsidian'
              ? data.leagueTier
              : 'bronze';
          return {
            uid: String(data.uid || d.id),
            displayName: String(data.displayName || 'Explorer'),
            xp: Math.max(0, Number(data.xp) || 0),
            level: Math.max(1, Number(data.level) || 1),
            weeklyXp: Math.max(0, Number(data.weeklyXp) || 0),
            weeklyFocusMinutes: Math.max(0, Number(data.weeklyFocusMinutes) || 0),
            currentStreak: Math.max(0, Number(data.currentStreak) || 0),
            weekKey: String(data.weekKey || weekKey),
            leagueTier: tier,
          };
        });
        setStandings(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'globalStandings');
      }
    );

    return unsub;
  }, [user, weekKey]);

  // Sync own public standing cleanly (debounced & skipped if unchanged)
  useEffect(() => {
    if (!user || optedOut) return;
    const displayName =
      (profile.displayName || user.displayName || 'Explorer')
        .trim()
        .slice(0, VALIDATION_LIMITS.MAX_DISPLAY_NAME) || 'Explorer';
    const level = Math.max(1, Math.min(999, computeLevelFromXp(profile.xp).level));
    const safeXp = Math.max(0, Math.min(10000000, profile.xp || 0));
    const safeStreak = Math.max(0, Math.min(10000, profile.currentStreak || 0));

    const sig = `${user.uid}|${displayName}|${safeXp}|${level}|${weeklyXp}|${weeklyFocusMinutes}|${safeStreak}|${weekKey}|${myLeagueTier}`;
    if (lastSyncedSigRef.current === sig) return;

    const timer = window.setTimeout(async () => {
      try {
        const ref = doc(db, 'globalStandings', user.uid);
        const existing = await getDoc(ref);
        if (!existing.exists()) {
          await setDoc(ref, {
            uid: user.uid,
            displayName,
            xp: safeXp,
            level,
            weeklyXp,
            weeklyFocusMinutes,
            currentStreak: safeStreak,
            weekKey,
            leagueTier: myLeagueTier,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(ref, {
            displayName,
            xp: safeXp,
            level,
            weeklyXp,
            weeklyFocusMinutes,
            currentStreak: safeStreak,
            weekKey,
            leagueTier: myLeagueTier,
            updatedAt: serverTimestamp(),
          });
        }
        lastSyncedSigRef.current = sig;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `globalStandings/${user.uid}`);
      }
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [
    user,
    optedOut,
    profile.displayName,
    profile.xp,
    profile.currentStreak,
    weeklyXp,
    weeklyFocusMinutes,
    weekKey,
    myLeagueTier,
  ]);

  const leaveGlobalLeague = useCallback(async () => {
    setOptedOut(true);
    try {
      localStorage.setItem(LEAGUE_OPT_OUT_KEY, '1');
    } catch {
      // ignore
    }
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'globalStandings', user.uid));
      lastSyncedSigRef.current = '';
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `globalStandings/${user.uid}`);
    }
  }, [user]);

  const joinGlobalLeague = useCallback(() => {
    setOptedOut(false);
    lastSyncedSigRef.current = '';
    try {
      localStorage.removeItem(LEAGUE_OPT_OUT_KEY);
    } catch {
      // ignore
    }
  }, []);

  return {
    standings,
    loading,
    optedOut,
    weekKey,
    weeklyXp,
    weeklyFocusMinutes,
    myLeagueTier,
    leaveGlobalLeague,
    joinGlobalLeague,
  };
}
