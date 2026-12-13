import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testConnection,
} from '../lib/firebase';
import {
  LEGACY_DEMO_HABIT_IDS,
  addDays,
  canFreezeYesterday,
  computeLevelFromXp,
  computeLogStats,
  computeRealStreakMetrics,
  formatDateKey,
  formatHabitValue,
  generateInviteCode,
  getGoalTimerStatus,
  hasActivityOnLog,
  isHabitRestDay,
} from '../lib/gamification';
import {
  DEFAULT_LOCKED_DISTRACTIONS,
  isWithinLockSchedule,
  serializeCustomDistraction,
} from '../lib/distractions';
import {
  decodeBrainDumpItems,
  encodeBrainDumpItems,
} from '../lib/productivityPlus';
import {
  BillingCycle,
  BrainDumpItem,
  DailyLog,
  FocusTimerSession,
  HabitGoal,
  HabitTimeOfDay,
  NudgeInboxItem,
  PlanTier,
  PodActivityEvent,
  PodActivityKind,
  PodInfo,
  PodInvitePreview,
  PodMemberSummary,
  RingPaletteId,
  UserPrivateInfo,
  UserProfile,
  VALIDATION_LIMITS,
} from '../types/habit';

const LOCAL_STORAGE_KEY = 'podsync_real_state_v5';
const SENT_NOTIFS_STORAGE_KEY = 'podsync_sent_notifs_v1';
const FOCUS_TIMER_STORAGE_KEY = 'podsync_focus_timer_v1';
const LAST_NUDGE_SEEN_KEY = 'podsync_last_nudge_seen_v1';
const NUDGE_INBOX_STORAGE_KEY = 'podsync_nudge_inbox_v1';

export interface ProductivityAlert {
  id: string;
  habitId?: string;
  title: string;
  body: string;
  kind: 'deadline' | 'motivation' | 'unlock' | 'nudge' | 'focus';
}

function sanitizeSubtasks(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim().slice(0, VALIDATION_LIMITS.MAX_SUBTASK_LENGTH))
    .slice(0, VALIDATION_LIMITS.MAX_SUBTASKS);
}

function sanitizeTimeOfDay(raw: unknown): HabitTimeOfDay {
  if (raw === 'morning' || raw === 'afternoon' || raw === 'evening' || raw === 'anytime') {
    return raw;
  }
  return 'anytime';
}

function sanitizeRestDays(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<number>();
  for (const val of raw) {
    const n = Number(val);
    if (Number.isInteger(n) && n >= 0 && n <= 6) {
      unique.add(n);
    }
  }
  return Array.from(unique).sort((a, b) => a - b).slice(0, VALIDATION_LIMITS.MAX_REST_DAYS);
}

function sanitizeCategory(raw: unknown): string {
  if (typeof raw !== 'string') return 'General';
  const trimmed = raw.trim().slice(0, VALIDATION_LIMITS.MAX_HABIT_CATEGORY);
  return trimmed || 'General';
}

function loadSavedNudgeInbox(): NudgeInboxItem[] {
  try {
    const raw = localStorage.getItem(NUDGE_INBOX_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 20);
  } catch {
    return [];
  }
}

function normalizeHabitGoal(
  raw: Partial<HabitGoal> & { id: string; ownerId: string },
  todayKey: string
): HabitGoal {
  const durationDays = Math.max(
    VALIDATION_LIMITS.MIN_DURATION_DAYS,
    Math.min(VALIDATION_LIMITS.MAX_DURATION_DAYS, Number(raw.durationDays) || 10)
  );
  const startDateKey =
    raw.startDateKey && VALIDATION_LIMITS.DATE_KEY_REGEX.test(raw.startDateKey)
      ? raw.startDateKey
      : todayKey;
  const deadlineDateKey =
    raw.deadlineDateKey && VALIDATION_LIMITS.DATE_KEY_REGEX.test(raw.deadlineDateKey)
      ? raw.deadlineDateKey
      : addDays(startDateKey, durationDays);
  const dailyDeadlineTime =
    raw.dailyDeadlineTime && VALIDATION_LIMITS.REMINDER_TIME_REGEX.test(raw.dailyDeadlineTime)
      ? raw.dailyDeadlineTime
      : '20:00';

  return {
    id: raw.id,
    ownerId: raw.ownerId,
    title: String(raw.title || 'Goal').slice(0, VALIDATION_LIMITS.MAX_HABIT_TITLE),
    icon: raw.icon || 'target',
    vizType: raw.vizType || 'bars',
    unit: String(raw.unit || 'pts').slice(0, VALIDATION_LIMITS.MAX_HABIT_UNIT),
    target: Math.max(0.5, Number(raw.target) || 1),
    step: Math.max(0.1, Number(raw.step) || 1),
    durationDays,
    startDateKey,
    deadlineDateKey,
    dailyDeadlineTime,
    isImportant: Boolean(raw.isImportant),
    subtasks: sanitizeSubtasks(raw.subtasks),
    stackAfterHabitId:
      typeof raw.stackAfterHabitId === 'string' &&
      VALIDATION_LIMITS.VALID_ID_REGEX.test(raw.stackAfterHabitId)
        ? raw.stackAfterHabitId
        : '',
    timeOfDay: sanitizeTimeOfDay(raw.timeOfDay),
    restDays: sanitizeRestDays(raw.restDays),
    category: sanitizeCategory(raw.category),
    sortOrder: Number(raw.sortOrder || 0),
    archived: Boolean(raw.archived),
  };
}

interface LocalStateSnapshot {
  profile: UserProfile;
  privateInfo: UserPrivateInfo;
  habits: HabitGoal[];
  logsByDate: Record<string, DailyLog>;
  darkMode: boolean;
}

function buildCleanLocalState(): LocalStateSnapshot {
  const uid = 'local-user';
  return {
    profile: {
      uid,
      displayName: 'You',
      ringPalette: 'emerald-berry',
      podId: '',
      xp: 0,
      level: 1,
      currentStreak: 0,
      bestStreak: 0,
      totalDays: 0,
      unlockedBadges: [],
      streakFreezes: 1,
      frozenDateKeys: [],
    },
    privateInfo: {
      uid,
      email: '',
      notificationsEnabled: true,
      reminderTime: '20:00',
      lockedDistractions: [...DEFAULT_LOCKED_DISTRACTIONS],
      strictLockEnabled: true,
      lockScheduleEnabled: false,
      lockWindowStart: '09:00',
      lockWindowEnd: '17:00',
      brainDumpItems: [],
      planTier: 'free',
      billingCycle: 'annual',
      proTrialEndsAtMs: 0,
    },
    habits: [],
    logsByDate: {},
    darkMode: false,
  };
}

function loadLocalState(todayKey: string): LocalStateSnapshot {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return buildCleanLocalState();
    const parsed = JSON.parse(raw) as Partial<LocalStateSnapshot>;
    if (!parsed.profile || !Array.isArray(parsed.habits) || !parsed.logsByDate) {
      return buildCleanLocalState();
    }

    const customHabits = parsed.habits
      .filter((h) => !LEGACY_DEMO_HABIT_IDS.has(h.id))
      .map((h) => normalizeHabitGoal({ ...h, ownerId: h.ownerId || 'local-user' }, todayKey));

    const cleanDefaults = buildCleanLocalState();
    return {
      profile: {
        ...cleanDefaults.profile,
        ...parsed.profile,
        streakFreezes:
          typeof parsed.profile.streakFreezes === 'number'
            ? Math.max(0, Math.min(VALIDATION_LIMITS.MAX_STREAK_FREEZES, parsed.profile.streakFreezes))
            : 1,
        frozenDateKeys: Array.isArray(parsed.profile.frozenDateKeys)
          ? parsed.profile.frozenDateKeys.slice(0, VALIDATION_LIMITS.MAX_FROZEN_DAYS)
          : [],
      },
      privateInfo: {
        ...cleanDefaults.privateInfo,
        ...(parsed.privateInfo || {}),
        lockedDistractions: Array.isArray(parsed.privateInfo?.lockedDistractions)
          ? parsed.privateInfo.lockedDistractions.slice(0, VALIDATION_LIMITS.MAX_LOCKED_DISTRACTIONS)
          : [...DEFAULT_LOCKED_DISTRACTIONS],
        strictLockEnabled: parsed.privateInfo?.strictLockEnabled ?? true,
        lockScheduleEnabled: Boolean(parsed.privateInfo?.lockScheduleEnabled),
        lockWindowStart:
          parsed.privateInfo?.lockWindowStart &&
          VALIDATION_LIMITS.REMINDER_TIME_REGEX.test(parsed.privateInfo.lockWindowStart)
            ? parsed.privateInfo.lockWindowStart
            : '09:00',
        lockWindowEnd:
          parsed.privateInfo?.lockWindowEnd &&
          VALIDATION_LIMITS.REMINDER_TIME_REGEX.test(parsed.privateInfo.lockWindowEnd)
            ? parsed.privateInfo.lockWindowEnd
            : '17:00',
        brainDumpItems: Array.isArray(parsed.privateInfo?.brainDumpItems)
          ? parsed.privateInfo.brainDumpItems.slice(0, VALIDATION_LIMITS.MAX_BRAIN_DUMP_ITEMS)
          : [],
        planTier: parsed.privateInfo?.planTier === 'pro' ? 'pro' : 'free',
        billingCycle: parsed.privateInfo?.billingCycle === 'monthly' ? 'monthly' : 'annual',
        proTrialEndsAtMs:
          typeof parsed.privateInfo?.proTrialEndsAtMs === 'number' &&
          parsed.privateInfo.proTrialEndsAtMs >= 0
            ? parsed.privateInfo.proTrialEndsAtMs
            : 0,
      },
      habits: customHabits,
      logsByDate: parsed.logsByDate,
      darkMode: Boolean(parsed.darkMode),
    };
  } catch {
    return buildCleanLocalState();
  }
}

function loadSavedFocusTimer(): FocusTimerSession | null {
  try {
    const raw = localStorage.getItem(FOCUS_TIMER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FocusTimerSession;
    if (!parsed || typeof parsed.remainingSeconds !== 'number') return null;
    if (parsed.running && parsed.startedAtMs) {
      const elapsed = Math.floor((Date.now() - parsed.startedAtMs) / 1000);
      const nextRem = Math.max(0, parsed.remainingSeconds - Math.max(0, elapsed));
      return {
        ...parsed,
        remainingSeconds: nextRem,
        startedAtMs: Date.now(),
      };
    }
    return parsed;
  } catch {
    return null;
  }
}

export function useHabitStore() {
  const todayKey = useMemo(() => formatDateKey(new Date()), []);
  const initialLocal = useMemo(() => loadLocalState(todayKey), [todayKey]);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeAlerts, setActiveAlerts] = useState<ProductivityAlert[]>([]);

  const [profile, setProfile] = useState<UserProfile>(initialLocal.profile);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo>(initialLocal.privateInfo);
  const [habits, setHabits] = useState<HabitGoal[]>(initialLocal.habits);
  const [logsByDate, setLogsByDate] = useState<Record<string, DailyLog>>(initialLocal.logsByDate);
  const [verifiedPodId, setVerifiedPodId] = useState<string>('');
  const [pod, setPod] = useState<PodInfo | null>(null);
  const [podMembers, setPodMembers] = useState<PodMemberSummary[]>([]);
  const [partner, setPartner] = useState<PodMemberSummary | null>(null);
  const [podActivities, setPodActivities] = useState<PodActivityEvent[]>([]);
  const [nudgeInbox, setNudgeInbox] = useState<NudgeInboxItem[]>(() => loadSavedNudgeInbox());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [darkMode, setDarkMode] = useState<boolean>(initialLocal.darkMode);
  const [focusSession, setFocusSession] = useState<FocusTimerSession | null>(() =>
    loadSavedFocusTimer()
  );
  const [streakPopup, setStreakPopup] = useState<{
    open: boolean;
    streakDays: number;
    title: string;
    subtitle: string;
  }>({
    open: false,
    streakDays: 0,
    title: 'Streak Started',
    subtitle: 'Log at least one goal each day to keep your streak alive.',
  });

  const persistedLogKeysRef = useRef<Set<string>>(new Set());
  const logSyncTimerRef = useRef<number | null>(null);
  const localGuestRef = useRef<{
    habits: HabitGoal[];
    logsByDate: Record<string, DailyLog>;
    profile: UserProfile;
    privateInfo: UserPrivateInfo;
  }>({
    habits: initialLocal.habits,
    logsByDate: initialLocal.logsByDate,
    profile: initialLocal.profile,
    privateInfo: initialLocal.privateInfo,
  });

  useEffect(() => {
    if (!user) {
      localGuestRef.current = { habits, logsByDate, profile, privateInfo };
    }
  }, [user, habits, logsByDate, profile, privateInfo]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  // Persist local guest state when not signed in
  useEffect(() => {
    if (user) return;
    try {
      const snapshot: LocalStateSnapshot = {
        profile,
        privateInfo,
        habits,
        logsByDate,
        darkMode,
      };
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors
    }
  }, [user, profile, privateInfo, habits, logsByDate, darkMode]);

  // Persist focus timer state locally across reloads
  useEffect(() => {
    try {
      if (focusSession) {
        localStorage.setItem(FOCUS_TIMER_STORAGE_KEY, JSON.stringify(focusSession));
      } else {
        localStorage.removeItem(FOCUS_TIMER_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, [focusSession]);

  // Test Firestore connection on boot
  useEffect(() => {
    void testConnection();
  }, []);

  const pushNotification = useCallback((alert: ProductivityAlert) => {
    setActiveAlerts((prev) =>
      prev.some((a) => a.id === alert.id) ? prev : [alert, ...prev].slice(0, 4)
    );
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(alert.title, {
          body: alert.body,
          icon: '/pwa-192x192.png',
          tag: alert.id,
        });
      } catch {
        // Ignore browser notification exceptions in restricted iframes
      }
    }
  }, []);

  const dismissAlert = useCallback((id: string) => {
    setActiveAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  // Load or bootstrap cloud data for authenticated user
  const hydrateCloudUser = useCallback(
    async (firebaseUser: User) => {
      setCloudLoading(true);
      const uid = firebaseUser.uid;
      try {
        const userRef = doc(db, 'users', uid);
        const privateRef = doc(db, 'users', uid, 'private', 'info');
        let userSnap;
        try {
          userSnap = await getDoc(userRef);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        }

        if (!userSnap.exists()) {
          const cleanName = (
            firebaseUser.displayName?.split(' ')[0] ||
            firebaseUser.displayName ||
            'Explorer'
          ).slice(0, VALIDATION_LIMITS.MAX_DISPLAY_NAME);

          const guest = localGuestRef.current;
          const guestHabits = guest.habits
            .filter((h) => !LEGACY_DEMO_HABIT_IDS.has(h.id))
            .map((h) => normalizeHabitGoal({ ...h, ownerId: uid }, todayKey));

          const realGuestLogs: Record<string, DailyLog> = {};
          Object.entries(guest.logsByDate).forEach(([dk, log]) => {
            if (VALIDATION_LIMITS.DATE_KEY_REGEX.test(dk) && hasActivityOnLog(log)) {
              realGuestLogs[dk] = { ...log, ownerId: uid };
            }
          });

          const frozenKeys = (guest.profile.frozenDateKeys || []).slice(
            0,
            VALIDATION_LIMITS.MAX_FROZEN_DAYS
          );
          const realMetrics = computeRealStreakMetrics(realGuestLogs, todayKey, frozenKeys);
          const totalRealXp = Object.values(realGuestLogs).reduce(
            (acc, l) => acc + (l.xpEarned || 0),
            0
          );
          const { level: computedLevel } = computeLevelFromXp(totalRealXp);

          const newProfile: UserProfile = {
            uid,
            displayName: cleanName,
            ringPalette: guest.profile.ringPalette || 'emerald-cyan',
            podId: '',
            xp: totalRealXp,
            level: computedLevel,
            currentStreak: realMetrics.currentStreak,
            bestStreak: realMetrics.bestStreak,
            totalDays: realMetrics.totalDays,
            unlockedBadges: guest.profile.unlockedBadges.slice(0, VALIDATION_LIMITS.MAX_BADGES),
            streakFreezes: Math.max(
              0,
              Math.min(VALIDATION_LIMITS.MAX_STREAK_FREEZES, guest.profile.streakFreezes ?? 1)
            ),
            frozenDateKeys: frozenKeys,
          };
          const newPrivate: UserPrivateInfo = {
            uid,
            email: (firebaseUser.email || '').slice(0, 160),
            notificationsEnabled: guest.privateInfo.notificationsEnabled ?? true,
            reminderTime: guest.privateInfo.reminderTime || '20:00',
            lockedDistractions: (
              guest.privateInfo.lockedDistractions || DEFAULT_LOCKED_DISTRACTIONS
            ).slice(0, VALIDATION_LIMITS.MAX_LOCKED_DISTRACTIONS),
            strictLockEnabled: guest.privateInfo.strictLockEnabled ?? true,
            lockScheduleEnabled: Boolean(guest.privateInfo.lockScheduleEnabled),
            lockWindowStart: guest.privateInfo.lockWindowStart || '09:00',
            lockWindowEnd: guest.privateInfo.lockWindowEnd || '17:00',
            brainDumpItems: (guest.privateInfo.brainDumpItems || []).slice(
              0,
              VALIDATION_LIMITS.MAX_BRAIN_DUMP_ITEMS
            ),
            planTier: guest.privateInfo.planTier === 'pro' ? 'pro' : 'free',
            billingCycle: guest.privateInfo.billingCycle === 'monthly' ? 'monthly' : 'annual',
            proTrialEndsAtMs:
              typeof guest.privateInfo.proTrialEndsAtMs === 'number' &&
              guest.privateInfo.proTrialEndsAtMs >= 0
                ? guest.privateInfo.proTrialEndsAtMs
                : 0,
          };

          const batch = writeBatch(db);
          batch.set(userRef, {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.set(privateRef, {
            ...newPrivate,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          for (const h of guestHabits) {
            const { id, ...rest } = h;
            batch.set(doc(db, 'users', uid, 'habits', id), {
              ...rest,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          Object.entries(realGuestLogs).forEach(([dk, logData]) => {
            batch.set(doc(db, 'users', uid, 'logs', dk), {
              ownerId: uid,
              dateKey: dk,
              entries: logData.entries || {},
              completedCount: logData.completedCount || 0,
              totalGoals: logData.totalGoals || 0,
              percent: logData.percent || 0,
              xpEarned: logData.xpEarned || 0,
              subtaskChecks: (logData.subtaskChecks || []).slice(0, VALIDATION_LIMITS.MAX_SUBTASK_CHECKS),
              focusMinutes: Math.max(0, Math.min(1440, logData.focusMinutes || 0)),
              note: (logData.note || '').slice(0, VALIDATION_LIMITS.MAX_NOTE_LENGTH),
              blockerTags: (logData.blockerTags || []).slice(0, VALIDATION_LIMITS.MAX_BLOCKER_TAGS),
              urgeResistedCount: Math.max(0, Math.min(500, logData.urgeResistedCount || 0)),
              lowBatteryMode: Boolean(logData.lowBatteryMode),
              topThreeIds: (logData.topThreeIds || []).slice(0, VALIDATION_LIMITS.MAX_TOP_THREE),
              dailyQuestClaimed: Boolean(logData.dailyQuestClaimed),
              activityHours: (logData.activityHours || []).slice(0, VALIDATION_LIMITS.MAX_ACTIVITY_HOURS),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            persistedLogKeysRef.current.add(dk);
          });

          try {
            await batch.commit();
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
          }

          setProfile(newProfile);
          setPrivateInfo(newPrivate);
          setHabits(guestHabits);
          setLogsByDate(realGuestLogs);
          setVerifiedPodId('');
          setPod(null);
          setPodMembers([]);
          setPartner(null);
        } else {
          const data = userSnap.data() as Partial<UserProfile>;
          let loadedHabits: HabitGoal[] = [];
          let loadedLogs: Record<string, DailyLog> = {};

          try {
            const privSnap = await getDoc(privateRef);
            if (privSnap.exists()) {
              const pData = privSnap.data() as Partial<UserPrivateInfo>;
              setPrivateInfo({
                uid: pData.uid || uid,
                email: pData.email || firebaseUser.email || '',
                notificationsEnabled: Boolean(pData.notificationsEnabled),
                reminderTime: pData.reminderTime || '20:00',
                lockedDistractions: Array.isArray(pData.lockedDistractions)
                  ? pData.lockedDistractions.slice(0, VALIDATION_LIMITS.MAX_LOCKED_DISTRACTIONS)
                  : [...DEFAULT_LOCKED_DISTRACTIONS],
                strictLockEnabled: pData.strictLockEnabled ?? true,
                lockScheduleEnabled: Boolean(pData.lockScheduleEnabled),
                lockWindowStart: pData.lockWindowStart || '09:00',
                lockWindowEnd: pData.lockWindowEnd || '17:00',
                brainDumpItems: Array.isArray(pData.brainDumpItems)
                  ? pData.brainDumpItems
                      .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
                      .slice(0, VALIDATION_LIMITS.MAX_BRAIN_DUMP_ITEMS)
                  : [],
                planTier: pData.planTier === 'pro' ? 'pro' : 'free',
                billingCycle: pData.billingCycle === 'monthly' ? 'monthly' : 'annual',
                proTrialEndsAtMs:
                  typeof pData.proTrialEndsAtMs === 'number' && pData.proTrialEndsAtMs >= 0
                    ? pData.proTrialEndsAtMs
                    : 0,
              });
            }
          } catch (err) {
            handleFirestoreError(err, OperationType.GET, `users/${uid}/private/info`);
          }

          // Load Habits (strip legacy demo goals if any existed from older seed)
          try {
            const habitsSnap = await getDocs(
              query(collection(db, 'users', uid, 'habits'), orderBy('sortOrder', 'asc'), limit(30))
            );
            const legacyDemoToArchive: string[] = [];
            loadedHabits = habitsSnap.docs
              .map((d) => {
                const hd = d.data();
                if (LEGACY_DEMO_HABIT_IDS.has(d.id) && !hd.archived) {
                  legacyDemoToArchive.push(d.id);
                }
                return normalizeHabitGoal(
                  {
                    id: d.id,
                    ownerId: hd.ownerId,
                    title: hd.title,
                    icon: hd.icon,
                    vizType: hd.vizType,
                    unit: hd.unit,
                    target: Number(hd.target),
                    step: Number(hd.step),
                    durationDays: hd.durationDays !== undefined ? Number(hd.durationDays) : 10,
                    startDateKey: hd.startDateKey,
                    deadlineDateKey: hd.deadlineDateKey,
                    dailyDeadlineTime: hd.dailyDeadlineTime,
                    isImportant: Boolean(hd.isImportant),
                    subtasks: sanitizeSubtasks(hd.subtasks),
                    stackAfterHabitId:
                      typeof hd.stackAfterHabitId === 'string' ? hd.stackAfterHabitId : '',
                    timeOfDay: sanitizeTimeOfDay(hd.timeOfDay),
                    restDays: sanitizeRestDays(hd.restDays),
                    category: sanitizeCategory(hd.category),
                    sortOrder: Number(hd.sortOrder || 0),
                    archived: Boolean(hd.archived),
                  },
                  todayKey
                );
              })
              .filter((h) => !LEGACY_DEMO_HABIT_IDS.has(h.id));

            if (legacyDemoToArchive.length > 0) {
              const cleanupBatch = writeBatch(db);
              for (const demoId of legacyDemoToArchive) {
                cleanupBatch.update(doc(db, 'users', uid, 'habits', demoId), {
                  archived: true,
                  updatedAt: serverTimestamp(),
                });
              }
              void cleanupBatch.commit().catch(() => {
                // ignore background cleanup error
              });
            }

            setHabits(loadedHabits);
          } catch (err) {
            handleFirestoreError(err, OperationType.LIST, `users/${uid}/habits`);
          }

          // Load Real Logs
          try {
            const logsSnap = await getDocs(
              query(collection(db, 'users', uid, 'logs'), orderBy('dateKey', 'desc'), limit(90))
            );
            const keys = new Set<string>();
            logsSnap.docs.forEach((d) => {
              const ld = d.data() as DailyLog;
              loadedLogs[d.id] = {
                ownerId: ld.ownerId,
                dateKey: ld.dateKey,
                entries: ld.entries || {},
                completedCount: Number(ld.completedCount || 0),
                totalGoals: Number(ld.totalGoals || 0),
                percent: Number(ld.percent || 0),
                xpEarned: Number(ld.xpEarned || 0),
                subtaskChecks: Array.isArray(ld.subtaskChecks) ? ld.subtaskChecks : [],
                focusMinutes: Number(ld.focusMinutes || 0),
                note: typeof ld.note === 'string' ? ld.note : '',
                blockerTags: Array.isArray(ld.blockerTags) ? ld.blockerTags : [],
                urgeResistedCount: Number(ld.urgeResistedCount || 0),
                lowBatteryMode: Boolean(ld.lowBatteryMode),
                topThreeIds: Array.isArray(ld.topThreeIds) ? ld.topThreeIds : [],
                dailyQuestClaimed: Boolean(ld.dailyQuestClaimed),
                activityHours: Array.isArray(ld.activityHours) ? ld.activityHours : [],
              };
              keys.add(d.id);
            });
            persistedLogKeysRef.current = keys;
            setLogsByDate(loadedLogs);
          } catch (err) {
            handleFirestoreError(err, OperationType.LIST, `users/${uid}/logs`);
          }

          const loadedFrozenKeys = Array.isArray(data.frozenDateKeys)
            ? data.frozenDateKeys.slice(0, VALIDATION_LIMITS.MAX_FROZEN_DAYS)
            : [];
          const realMetrics = computeRealStreakMetrics(
            loadedLogs,
            todayKey,
            loadedFrozenKeys,
            loadedHabits
          );

          // Verify pod membership BEFORE setting profile.podId or attaching pod listeners
          let nextVerifiedPodId = '';
          if (data.podId) {
            try {
              const memberSnap = await getDoc(doc(db, 'pods', data.podId, 'members', uid));
              if (memberSnap.exists()) {
                try {
                  const podSnap = await getDoc(doc(db, 'pods', data.podId));
                  if (podSnap.exists()) {
                    nextVerifiedPodId = data.podId;
                    setPod(podSnap.data() as PodInfo);
                  } else {
                    setPod(null);
                    setPodMembers([]);
                    setPartner(null);
                    await updateDoc(userRef, { podId: '', updatedAt: serverTimestamp() }).catch(
                      () => {}
                    );
                  }
                } catch (err) {
                  handleFirestoreError(err, OperationType.GET, `pods/${data.podId}`);
                }
              } else {
                // Stale podId on user profile (user is no longer a member) — self-heal cleanly
                setPod(null);
                setPodMembers([]);
                setPartner(null);
                await updateDoc(userRef, { podId: '', updatedAt: serverTimestamp() }).catch(
                  () => {}
                );
              }
            } catch (err) {
              handleFirestoreError(err, OperationType.GET, `pods/${data.podId}/members/${uid}`);
            }
          } else {
            setPod(null);
            setPodMembers([]);
            setPartner(null);
          }

          setVerifiedPodId(nextVerifiedPodId);
          setProfile({
            uid: data.uid || uid,
            displayName: data.displayName || 'Explorer',
            ringPalette: data.ringPalette || 'emerald-cyan',
            podId: nextVerifiedPodId,
            xp: Number(data.xp || 0),
            level: Number(data.level || 1),
            currentStreak: realMetrics.currentStreak,
            bestStreak: Math.max(Number(data.bestStreak || 0), realMetrics.bestStreak),
            totalDays: Math.max(Number(data.totalDays || 0), realMetrics.totalDays),
            unlockedBadges: Array.isArray(data.unlockedBadges) ? data.unlockedBadges : [],
            streakFreezes:
              typeof data.streakFreezes === 'number'
                ? Math.max(0, Math.min(VALIDATION_LIMITS.MAX_STREAK_FREEZES, data.streakFreezes))
                : 1,
            frozenDateKeys: loadedFrozenKeys,
          });
        }
      } finally {
        setCloudLoading(false);
      }
    },
    [todayKey]
  );

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        setVerifiedPodId('');
        void hydrateCloudUser(firebaseUser);
      } else {
        persistedLogKeysRef.current.clear();
        setVerifiedPodId('');
        setPod(null);
        setPodMembers([]);
        setPartner(null);
      }
    });
    return unsub;
  }, [hydrateCloudUser]);

  // Live Pod + Members + Activities Listener when signed in and membership is verified
  useEffect(() => {
    if (!authReady || !user || !verifiedPodId || profile.podId !== verifiedPodId) {
      return;
    }
    const activePodId = verifiedPodId;
    const membersPath = `pods/${activePodId}/members`;
    const q = query(collection(db, 'pods', activePodId, 'members'), limit(4));
    const unsubMembers = onSnapshot(
      q,
      (snap) => {
        const list: PodMemberSummary[] = snap.docs.map((d) => d.data() as PodMemberSummary);
        setPodMembers(list);
        const other = list.find((m) => m.uid !== user.uid) || null;
        setPartner(other);

        // Surface incoming partner accountability nudge & record in inbox
        const me = list.find((m) => m.uid === user.uid);
        if (me?.nudgeAtMs && me.nudgeMessage) {
          const item: NudgeInboxItem = {
            id: `nudge_${me.nudgeAtMs}`,
            fromUid: other?.uid || 'partner',
            fromName: me.nudgeFromName || other?.displayName || 'Your Partner',
            message: me.nudgeMessage,
            createdAtMs: me.nudgeAtMs,
          };
          setNudgeInbox((prev) => {
            if (prev.some((x) => x.createdAtMs === item.createdAtMs && x.message === item.message)) {
              return prev;
            }
            const next = [item, ...prev].slice(0, 20);
            try {
              localStorage.setItem(NUDGE_INBOX_STORAGE_KEY, JSON.stringify(next));
            } catch {
              // ignore
            }
            return next;
          });

          let lastSeen = 0;
          try {
            lastSeen = Number(localStorage.getItem(LAST_NUDGE_SEEN_KEY) || 0);
          } catch {
            lastSeen = 0;
          }
          if (me.nudgeAtMs > lastSeen) {
            try {
              localStorage.setItem(LAST_NUDGE_SEEN_KEY, String(me.nudgeAtMs));
            } catch {
              // ignore
            }
            pushNotification({
              id: `nudge_${me.nudgeAtMs}`,
              title: `Nudge from ${me.nudgeFromName || 'Your Partner'}`,
              body: me.nudgeMessage,
              kind: 'nudge',
            });
          }
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, membersPath);
      }
    );

    const podDocRef = doc(db, 'pods', activePodId);
    const unsubPod = onSnapshot(
      podDocRef,
      (snap) => {
        if (snap.exists()) {
          setPod(snap.data() as PodInfo);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `pods/${activePodId}`);
      }
    );

    const activitiesPath = `pods/${activePodId}/activities`;
    const activitiesQuery = query(
      collection(db, 'pods', activePodId, 'activities'),
      orderBy('createdAtMs', 'desc'),
      limit(15)
    );
    const unsubActivities = onSnapshot(
      activitiesQuery,
      (snap) => {
        const events: PodActivityEvent[] = snap.docs.map((d) => {
          const data = d.data() as Omit<PodActivityEvent, 'id'>;
          return {
            id: d.id,
            authorId: data.authorId,
            authorName: data.authorName,
            kind: data.kind,
            emoji: data.emoji || '',
            message: data.message,
            createdAtMs: Number(data.createdAtMs || 0),
          };
        });
        setPodActivities(events);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, activitiesPath);
      }
    );

    return () => {
      unsubMembers();
      unsubPod();
      unsubActivities();
    };
  }, [authReady, user, verifiedPodId, profile.podId, pushNotification]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setAuthError(msg);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    const clean = buildCleanLocalState();
    try {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    } catch {
      // ignore
    }
    setProfile(clean.profile);
    setPrivateInfo(clean.privateInfo);
    setHabits(clean.habits);
    setLogsByDate(clean.logsByDate);
    setVerifiedPodId('');
    setPartner(null);
    setPod(null);
    setPodMembers([]);
    setPodActivities([]);
  }, []);

  const activeHabits = useMemo(
    () => habits.filter((h) => !h.archived).sort((a, b) => a.sortOrder - b.sortOrder),
    [habits]
  );

  const selectedLog: DailyLog = useMemo(() => {
    const existing = logsByDate[selectedDateKey];
    const baseStats = computeLogStats(activeHabits, existing?.entries || {}, false, selectedDateKey);
    if (!existing) {
      return {
        ownerId: profile.uid,
        dateKey: selectedDateKey,
        entries: {},
        ...baseStats,
        subtaskChecks: [],
        focusMinutes: 0,
        note: '',
        blockerTags: [],
        urgeResistedCount: 0,
        lowBatteryMode: false,
        topThreeIds: [],
        dailyQuestClaimed: false,
        activityHours: [],
      };
    }
    return {
      ...existing,
      ...baseStats,
      subtaskChecks: existing.subtaskChecks || [],
      focusMinutes: existing.focusMinutes || 0,
      note: existing.note || '',
      blockerTags: existing.blockerTags || [],
      urgeResistedCount: existing.urgeResistedCount || 0,
      activityHours: existing.activityHours || [],
    };
  }, [logsByDate, selectedDateKey, profile.uid, activeHabits]);

  const yesterdayKey = useMemo(() => addDays(selectedDateKey, -1), [selectedDateKey]);
  const yesterdayPercent = logsByDate[yesterdayKey]?.percent ?? 0;

  // Sync a DailyLog + real gamification stats + real member summary to Firestore
  const persistDailyLogToCloud = useCallback(
    async (
      uid: string,
      nextLog: DailyLog,
      nextProfileStats: Pick<
        UserProfile,
        | 'xp'
        | 'level'
        | 'currentStreak'
        | 'bestStreak'
        | 'totalDays'
        | 'unlockedBadges'
        | 'streakFreezes'
        | 'frozenDateKeys'
      >,
      podId: string,
      displayName: string,
      currentHabits: HabitGoal[],
      currentPod: PodInfo | null
    ) => {
      const logRef = doc(db, 'users', uid, 'logs', nextLog.dateKey);
      const sanitizedEntries: Record<string, number> = {};
      Object.entries(nextLog.entries)
        .slice(0, VALIDATION_LIMITS.MAX_ENTRIES_MAP)
        .forEach(([k, v]) => {
          if (VALIDATION_LIMITS.VALID_ID_REGEX.test(k) && Number.isFinite(v) && v >= 0) {
            sanitizedEntries[k] = Number(v);
          }
        });

      const sanitizedSubtaskChecks = (nextLog.subtaskChecks || [])
        .filter((s) => typeof s === 'string' && s.length >= 1 && s.length <= 80)
        .slice(0, VALIDATION_LIMITS.MAX_SUBTASK_CHECKS);
      const sanitizedFocusMinutes = Math.max(
        0,
        Math.min(1440, Math.round(Number(nextLog.focusMinutes || 0)))
      );
      const sanitizedNote = (nextLog.note || '').slice(0, VALIDATION_LIMITS.MAX_NOTE_LENGTH);
      const sanitizedBlockerTags = (nextLog.blockerTags || [])
        .filter((t) => typeof t === 'string' && t.trim().length >= 1)
        .map((t) => t.trim().slice(0, 32))
        .slice(0, VALIDATION_LIMITS.MAX_BLOCKER_TAGS);
      const sanitizedUrges = Math.max(
        0,
        Math.min(500, Math.round(Number(nextLog.urgeResistedCount || 0)))
      );
      const sanitizedLowBattery = Boolean(nextLog.lowBatteryMode);
      const sanitizedTopThree = (nextLog.topThreeIds || [])
        .filter((id) => typeof id === 'string' && VALIDATION_LIMITS.VALID_ID_REGEX.test(id))
        .slice(0, VALIDATION_LIMITS.MAX_TOP_THREE);
      const sanitizedQuestClaimed = Boolean(nextLog.dailyQuestClaimed);
      const sanitizedHours = (nextLog.activityHours || [])
        .filter((h) => typeof h === 'number' && Number.isInteger(h) && h >= 0 && h <= 23)
        .slice(-VALIDATION_LIMITS.MAX_ACTIVITY_HOURS);

      const isUpdate = persistedLogKeysRef.current.has(nextLog.dateKey);
      try {
        if (isUpdate) {
          await updateDoc(logRef, {
            entries: sanitizedEntries,
            completedCount: nextLog.completedCount,
            totalGoals: nextLog.totalGoals,
            percent: nextLog.percent,
            xpEarned: nextLog.xpEarned,
            subtaskChecks: sanitizedSubtaskChecks,
            focusMinutes: sanitizedFocusMinutes,
            note: sanitizedNote,
            blockerTags: sanitizedBlockerTags,
            urgeResistedCount: sanitizedUrges,
            lowBatteryMode: sanitizedLowBattery,
            topThreeIds: sanitizedTopThree,
            dailyQuestClaimed: sanitizedQuestClaimed,
            activityHours: sanitizedHours,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(logRef, {
            ownerId: uid,
            dateKey: nextLog.dateKey,
            entries: sanitizedEntries,
            completedCount: nextLog.completedCount,
            totalGoals: nextLog.totalGoals,
            percent: nextLog.percent,
            xpEarned: nextLog.xpEarned,
            subtaskChecks: sanitizedSubtaskChecks,
            focusMinutes: sanitizedFocusMinutes,
            note: sanitizedNote,
            blockerTags: sanitizedBlockerTags,
            urgeResistedCount: sanitizedUrges,
            lowBatteryMode: sanitizedLowBattery,
            topThreeIds: sanitizedTopThree,
            dailyQuestClaimed: sanitizedQuestClaimed,
            activityHours: sanitizedHours,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          persistedLogKeysRef.current.add(nextLog.dateKey);
        }
      } catch (err) {
        handleFirestoreError(
          err,
          isUpdate ? OperationType.UPDATE : OperationType.CREATE,
          `users/${uid}/logs/${nextLog.dateKey}`
        );
      }

      try {
        await updateDoc(doc(db, 'users', uid), {
          xp: nextProfileStats.xp,
          level: nextProfileStats.level,
          currentStreak: nextProfileStats.currentStreak,
          bestStreak: nextProfileStats.bestStreak,
          totalDays: nextProfileStats.totalDays,
          unlockedBadges: nextProfileStats.unlockedBadges.slice(0, VALIDATION_LIMITS.MAX_BADGES),
          streakFreezes: Math.max(
            0,
            Math.min(VALIDATION_LIMITS.MAX_STREAK_FREEZES, nextProfileStats.streakFreezes)
          ),
          frozenDateKeys: nextProfileStats.frozenDateKeys.slice(0, VALIDATION_LIMITS.MAX_FROZEN_DAYS),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }

      if (podId && nextLog.dateKey === todayKey) {
        const highlights = currentHabits
          .filter((h) => !h.archived)
          .slice(0, 8)
          .map((h) =>
            `${h.title}: ${formatHabitValue(sanitizedEntries[h.id] || 0, h.unit)}`.slice(0, 80)
          );
        try {
          await updateDoc(doc(db, 'pods', podId, 'members', uid), {
            displayName: displayName.slice(0, VALIDATION_LIMITS.MAX_DISPLAY_NAME) || 'Explorer',
            todayPercent: nextLog.percent,
            completedCount: nextLog.completedCount,
            totalGoals: nextLog.totalGoals,
            currentStreak: nextProfileStats.currentStreak,
            highlights,
            lastDateKey: nextLog.dateKey,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `pods/${podId}/members/${uid}`);
        }

        if (currentPod) {
          try {
            await updateDoc(doc(db, 'pods', podId), {
              currentStreak: Math.max(currentPod.currentStreak, nextProfileStats.currentStreak),
              bestStreak: Math.max(currentPod.bestStreak, nextProfileStats.bestStreak),
              totalDays: Math.max(currentPod.totalDays, nextProfileStats.totalDays),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, `pods/${podId}`);
          }
        }
      }
    },
    [todayKey]
  );

  const commitDailyLogMutation = useCallback(
    (
      targetDateKey: string,
      buildNextLog: (prevLog: DailyLog) => DailyLog,
      extraXpBonus = 0,
      trackHour = false
    ) => {
      const prevLog: DailyLog = logsByDate[targetDateKey] || {
        ownerId: profile.uid,
        dateKey: targetDateKey,
        entries: {},
        completedCount: 0,
        totalGoals: activeHabits.length,
        percent: 0,
        xpEarned: 0,
        subtaskChecks: [],
        focusMinutes: 0,
        note: '',
        blockerTags: [],
        urgeResistedCount: 0,
        lowBatteryMode: false,
        topThreeIds: [],
        dailyQuestClaimed: false,
        activityHours: [],
      };
      const prevStats = computeLogStats(activeHabits, prevLog.entries, false, targetDateKey);
      const nextRaw = buildNextLog(prevLog);
      const nextStats = computeLogStats(activeHabits, nextRaw.entries, false, targetDateKey);

      const nextHours = trackHour
        ? [...(nextRaw.activityHours || []), new Date().getHours()].slice(
            -VALIDATION_LIMITS.MAX_ACTIVITY_HOURS
          )
        : nextRaw.activityHours || [];

      const nextLog: DailyLog = {
        ...nextRaw,
        ownerId: profile.uid,
        dateKey: targetDateKey,
        activityHours: nextHours,
        ...nextStats,
      };

      const nextLogsMap = { ...logsByDate, [targetDateKey]: nextLog };
      const realMetrics = computeRealStreakMetrics(
        nextLogsMap,
        todayKey,
        profile.frozenDateKeys,
        activeHabits
      );

      const xpDelta = nextStats.xpEarned - prevStats.xpEarned;
      const justCompletedAll =
        prevStats.percent < 100 && nextStats.percent === 100 && activeHabits.length > 0;
      const streakIncreased =
        realMetrics.currentStreak > profile.currentStreak && realMetrics.currentStreak > 0;

      const nextBadges = new Set(profile.unlockedBadges);
      const anyProgress =
        Object.values(nextLog.entries).some((v) => v > 0) || (nextLog.focusMinutes || 0) > 0;
      if (anyProgress) nextBadges.add('first-step');
      if (nextStats.percent === 100 && activeHabits.length > 0) nextBadges.add('perfect-day');
      const finishedImportant = activeHabits.some(
        (h) => h.isImportant && (nextLog.entries[h.id] || 0) >= h.target
      );
      if (finishedImportant) {
        nextBadges.add('focus-master');
      }
      if (realMetrics.currentStreak >= 3) nextBadges.add('streak-3');
      if (realMetrics.currentStreak >= 7) nextBadges.add('streak-7');
      if (realMetrics.currentStreak >= 12) nextBadges.add('streak-12');

      // Award +1 streak freeze upon hitting a 7-day multiple milestone
      const hitSevenDayMilestone =
        streakIncreased &&
        realMetrics.currentStreak > 0 &&
        realMetrics.currentStreak % 7 === 0 &&
        profile.streakFreezes < VALIDATION_LIMITS.MAX_STREAK_FREEZES;
      const nextFreezes = hitSevenDayMilestone
        ? Math.min(VALIDATION_LIMITS.MAX_STREAK_FREEZES, profile.streakFreezes + 1)
        : profile.streakFreezes;

      const nextXp = Math.max(0, profile.xp + xpDelta + extraXpBonus + (justCompletedAll ? 50 : 0));
      const { level: nextLevel } = computeLevelFromXp(nextXp);
      const nextProfileStats = {
        xp: nextXp,
        level: nextLevel,
        currentStreak: realMetrics.currentStreak,
        bestStreak: Math.max(profile.bestStreak, realMetrics.bestStreak),
        totalDays: realMetrics.totalDays,
        unlockedBadges: Array.from(nextBadges).slice(0, VALIDATION_LIMITS.MAX_BADGES),
        streakFreezes: nextFreezes,
        frozenDateKeys: profile.frozenDateKeys,
      };

      setLogsByDate(nextLogsMap);
      setProfile((prev) => ({ ...prev, ...nextProfileStats }));

      if (justCompletedAll || streakIncreased) {
        setStreakPopup({
          open: true,
          streakDays: nextProfileStats.currentStreak,
          title: `${nextProfileStats.currentStreak} Day Streak`,
          subtitle: partner
            ? `Keep the streak alive together. Both you and ${partner.displayName} log at least one goal each day.`
            : 'Keep your streak alive by logging at least one goal each day.',
        });
      }

      if (user) {
        if (logSyncTimerRef.current) {
          window.clearTimeout(logSyncTimerRef.current);
        }
        logSyncTimerRef.current = window.setTimeout(() => {
          void persistDailyLogToCloud(
            user.uid,
            nextLog,
            nextProfileStats,
            profile.podId,
            profile.displayName,
            activeHabits,
            pod
          );
        }, 400);
      }
    },
    [logsByDate, profile, activeHabits, todayKey, partner, user, pod, persistDailyLogToCloud]
  );

  const postPodActivity = useCallback(
    async (kind: PodActivityKind, emoji: string, message: string) => {
      if (!user || !verifiedPodId) return;
      const cleanMessage = message.trim().slice(0, VALIDATION_LIMITS.MAX_ACTIVITY_MESSAGE);
      if (!cleanMessage) return;
      const cleanEmoji = emoji.trim().slice(0, VALIDATION_LIMITS.MAX_ACTIVITY_EMOJI);
      const actId = `act_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      try {
        await setDoc(doc(db, 'pods', verifiedPodId, 'activities', actId), {
          authorId: user.uid,
          authorName:
            profile.displayName.slice(0, VALIDATION_LIMITS.MAX_DISPLAY_NAME) || 'Explorer',
          kind,
          emoji: cleanEmoji,
          message: cleanMessage,
          createdAtMs: Date.now(),
          createdAt: serverTimestamp(),
        });
      } catch {
        // Best-effort feed event
      }
    },
    [user, verifiedPodId, profile.displayName]
  );

  const logHabitValue = useCallback(
    (habitId: string, rawValue: number) => {
      const clampedVal = Math.max(0, Math.min(VALIDATION_LIMITS.MAX_HABIT_TARGET, rawValue));
      const habit = activeHabits.find((h) => h.id === habitId);
      const curLog = logsByDate[selectedDateKey];
      const prevVal = Number(curLog?.entries[habitId] || 0);
      const effTarget = habit ? habit.target : 1;
      const justCompletedHabit = Boolean(habit && prevVal < effTarget && clampedVal >= effTarget);

      let stackComboXp = 0;
      if (justCompletedHabit && habit?.stackAfterHabitId) {
        const parent = activeHabits.find((h) => h.id === habit.stackAfterHabitId);
        if (parent) {
          const parentDone = Number(curLog?.entries[parent.id] || 0) >= parent.target;
          if (parentDone) {
            stackComboXp = 15;
          }
        }
      }

      commitDailyLogMutation(
        selectedDateKey,
        (prevLog) => ({
          ...prevLog,
          entries: { ...prevLog.entries, [habitId]: clampedVal },
        }),
        stackComboXp,
        clampedVal > prevVal
      );

      if (justCompletedHabit && habit && selectedDateKey === todayKey) {
        void postPodActivity('goal', '✓', `Completed ${habit.title}`);
      }
    },
    [activeHabits, commitDailyLogMutation, logsByDate, selectedDateKey, todayKey, postPodActivity]
  );

  const nudgeHabit = useCallback(
    (habit: HabitGoal, direction: 1 | -1) => {
      const current = Number(selectedLog.entries[habit.id] || 0);
      const next = Math.max(
        0,
        Math.min(habit.target * 1.5, Number((current + direction * habit.step).toFixed(2)))
      );
      logHabitValue(habit.id, next);
    },
    [selectedLog.entries, logHabitValue]
  );

  const toggleSubtask = useCallback(
    (habit: HabitGoal, subtaskIndex: number) => {
      if (!habit.subtasks || habit.subtasks.length === 0) return;
      const token = `${habit.id}:${subtaskIndex}`;
      commitDailyLogMutation(
        selectedDateKey,
        (prevLog) => {
          const currentChecks = new Set(prevLog.subtaskChecks || []);
          if (currentChecks.has(token)) {
            currentChecks.delete(token);
          } else {
            currentChecks.add(token);
          }
          const checkedCount = habit.subtasks.filter((_, idx) =>
            currentChecks.has(`${habit.id}:${idx}`)
          ).length;
          const effTarget = habit.target;
          const scaledValue =
            checkedCount >= habit.subtasks.length
              ? effTarget
              : Number(((checkedCount / habit.subtasks.length) * effTarget).toFixed(1));

          return {
            ...prevLog,
            subtaskChecks: Array.from(currentChecks).slice(0, VALIDATION_LIMITS.MAX_SUBTASK_CHECKS),
            entries: {
              ...prevLog.entries,
              [habit.id]: scaledValue,
            },
          };
        },
        0,
        true
      );
    },
    [commitDailyLogMutation, selectedDateKey]
  );

  const saveDailyReflection = useCallback(
    (dateKey: string, note: string, blockerTags: string[]) => {
      const cleanNote = note.trim().slice(0, VALIDATION_LIMITS.MAX_NOTE_LENGTH);
      const cleanTags = blockerTags
        .map((t) => t.trim().slice(0, 32))
        .filter(Boolean)
        .slice(0, VALIDATION_LIMITS.MAX_BLOCKER_TAGS);
      commitDailyLogMutation(dateKey, (prevLog) => ({
        ...prevLog,
        note: cleanNote,
        blockerTags: cleanTags,
      }));
    },
    [commitDailyLogMutation]
  );

  const recordUrgeResisted = useCallback(
    (appName?: string, triggerReason?: string) => {
      commitDailyLogMutation(
        todayKey,
        (prevLog) => ({
          ...prevLog,
          urgeResistedCount: Math.min(500, (prevLog.urgeResistedCount || 0) + 1),
        }),
        10
      );
      if (appName) {
        const reasonSuffix = triggerReason ? ` (${triggerReason})` : '';
        pushNotification({
          id: `urge_${Date.now()}`,
          title: `Urge Resisted (+10 XP · +15m saved)`,
          body: `Blocked ${appName}${reasonSuffix} and stayed focused.`,
          kind: 'focus',
        });
        if (profile.podId && user) {
          void postPodActivity('focus', '🛡️', `Resisted ${appName}${reasonSuffix} (+15m saved)`);
        }
      }
    },
    [commitDailyLogMutation, postPodActivity, profile.podId, pushNotification, todayKey, user]
  );

  const reportEmergencyBypass = useCallback(
    (appName: string) => {
      if (profile.podId && user) {
        void postPodActivity('nudge', '⚠️', `Used 5m emergency pass for ${appName}`);
      }
    },
    [postPodActivity, profile.podId, user]
  );

  const todayFullLog: DailyLog = useMemo(() => {
    const existing = logsByDate[todayKey];
    const baseStats = computeLogStats(activeHabits, existing?.entries || {}, false, todayKey);
    if (!existing) {
      return {
        ownerId: profile.uid,
        dateKey: todayKey,
        entries: {},
        ...baseStats,
        subtaskChecks: [],
        focusMinutes: 0,
        note: '',
        blockerTags: [],
        urgeResistedCount: 0,
        lowBatteryMode: false,
        topThreeIds: [],
        dailyQuestClaimed: false,
        activityHours: [],
      };
    }
    return {
      ...existing,
      ...baseStats,
      subtaskChecks: existing.subtaskChecks || [],
      focusMinutes: existing.focusMinutes || 0,
      note: existing.note || '',
      blockerTags: existing.blockerTags || [],
      urgeResistedCount: existing.urgeResistedCount || 0,
      activityHours: existing.activityHours || [],
    };
  }, [logsByDate, todayKey, profile.uid, activeHabits]);

  const saveHabitGoal = useCallback(
    async (
      input: Omit<
        HabitGoal,
        'id' | 'ownerId' | 'sortOrder' | 'archived' | 'deadlineDateKey' | 'subtasks'
      > & {
        id?: string;
        deadlineDateKey?: string;
        subtasks?: string[];
      }
    ) => {
      const isEditing = Boolean(input.id && habits.some((h) => h.id === input.id));
      const habitId =
        input.id && VALIDATION_LIMITS.VALID_ID_REGEX.test(input.id)
          ? input.id
          : `habit_${Date.now().toString(36)}`;

      const cleanTitle = input.title.trim().slice(0, VALIDATION_LIMITS.MAX_HABIT_TITLE) || 'Goal';
      const cleanUnit = input.unit.trim().slice(0, VALIDATION_LIMITS.MAX_HABIT_UNIT) || 'pts';
      const cleanTarget = Math.max(
        0.5,
        Math.min(VALIDATION_LIMITS.MAX_HABIT_TARGET, Number(input.target) || 1)
      );
      const cleanStep = Math.max(
        0.1,
        Math.min(VALIDATION_LIMITS.MAX_HABIT_STEP, Number(input.step) || 1)
      );
      const cleanDuration = Math.max(
        VALIDATION_LIMITS.MIN_DURATION_DAYS,
        Math.min(VALIDATION_LIMITS.MAX_DURATION_DAYS, Math.round(Number(input.durationDays) || 10))
      );
      const existingHabit = habits.find((h) => h.id === habitId);
      const cleanStart =
        input.startDateKey && VALIDATION_LIMITS.DATE_KEY_REGEX.test(input.startDateKey)
          ? input.startDateKey
          : existingHabit?.startDateKey || todayKey;
      const cleanDeadline =
        input.deadlineDateKey && VALIDATION_LIMITS.DATE_KEY_REGEX.test(input.deadlineDateKey)
          ? input.deadlineDateKey
          : addDays(cleanStart, cleanDuration);
      const cleanDailyTime =
        input.dailyDeadlineTime && VALIDATION_LIMITS.REMINDER_TIME_REGEX.test(input.dailyDeadlineTime)
          ? input.dailyDeadlineTime
          : '20:00';
      const cleanSubtasks = sanitizeSubtasks(input.subtasks);

      const nextHabit: HabitGoal = {
        id: habitId,
        ownerId: profile.uid,
        title: cleanTitle,
        icon: input.icon,
        vizType: input.vizType,
        unit: cleanUnit,
        target: cleanTarget,
        step: cleanStep,
        durationDays: cleanDuration,
        startDateKey: cleanStart,
        deadlineDateKey: cleanDeadline,
        dailyDeadlineTime: cleanDailyTime,
        isImportant: Boolean(input.isImportant),
        subtasks: cleanSubtasks,
        stackAfterHabitId:
          typeof input.stackAfterHabitId === 'string' &&
          VALIDATION_LIMITS.VALID_ID_REGEX.test(input.stackAfterHabitId) &&
          input.stackAfterHabitId !== habitId
            ? input.stackAfterHabitId
            : '',
        timeOfDay: sanitizeTimeOfDay(input.timeOfDay),
        restDays: sanitizeRestDays(input.restDays),
        category: sanitizeCategory(input.category ?? existingHabit?.category),
        sortOrder: existingHabit ? existingHabit.sortOrder : habits.length,
        archived: false,
      };

      setHabits((prev) =>
        isEditing ? prev.map((h) => (h.id === habitId ? nextHabit : h)) : [...prev, nextHabit]
      );

      if (!profile.unlockedBadges.includes('goal-architect')) {
        setProfile((prev) => ({
          ...prev,
          xp: prev.xp + 80,
          unlockedBadges: [...prev.unlockedBadges, 'goal-architect'].slice(
            0,
            VALIDATION_LIMITS.MAX_BADGES
          ),
        }));
      }

      if (user) {
        const habitRef = doc(db, 'users', user.uid, 'habits', habitId);
        const { id: _omitId, ...payload } = nextHabit;
        try {
          if (isEditing) {
            await updateDoc(habitRef, {
              title: payload.title,
              icon: payload.icon,
              vizType: payload.vizType,
              unit: payload.unit,
              target: payload.target,
              step: payload.step,
              durationDays: payload.durationDays,
              startDateKey: payload.startDateKey,
              deadlineDateKey: payload.deadlineDateKey,
              dailyDeadlineTime: payload.dailyDeadlineTime,
              isImportant: payload.isImportant,
              subtasks: payload.subtasks,
              stackAfterHabitId: payload.stackAfterHabitId || '',
              timeOfDay: payload.timeOfDay || 'anytime',
              restDays: payload.restDays || [],
              category: payload.category || 'General',
              sortOrder: payload.sortOrder,
              archived: payload.archived,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(habitRef, {
              ...payload,
              ownerId: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(
            err,
            isEditing ? OperationType.UPDATE : OperationType.CREATE,
            `users/${user.uid}/habits/${habitId}`
          );
        }
      }
    },
    [habits, profile.uid, profile.unlockedBadges, todayKey, user]
  );

  const archiveHabitGoal = useCallback(
    async (habitId: string) => {
      setHabits((prev) => prev.filter((h) => h.id !== habitId));
      if (user) {
        try {
          await updateDoc(doc(db, 'users', user.uid, 'habits', habitId), {
            archived: true,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/habits/${habitId}`);
        }
      }
    },
    [user]
  );

  const applyPresetGoals = useCallback(async () => {
    // Demo preset seeding intentionally removed — users create their own productivity goals
  }, []);

  const updateProfilePreferences = useCallback(
    async (updates: {
      displayName?: string;
      ringPalette?: RingPaletteId;
      notificationsEnabled?: boolean;
      reminderTime?: string;
      lockedDistractions?: string[];
      strictLockEnabled?: boolean;
      lockScheduleEnabled?: boolean;
      lockWindowStart?: string;
      lockWindowEnd?: string;
      brainDumpItems?: string[];
      planTier?: PlanTier;
      billingCycle?: BillingCycle;
      proTrialEndsAtMs?: number;
    }) => {
      const nextName =
        updates.displayName !== undefined
          ? updates.displayName.trim().slice(0, VALIDATION_LIMITS.MAX_DISPLAY_NAME) ||
            profile.displayName
          : profile.displayName;
      const nextPalette = updates.ringPalette ?? profile.ringPalette;
      const nextNotif = updates.notificationsEnabled ?? privateInfo.notificationsEnabled;
      const nextReminder =
        updates.reminderTime && VALIDATION_LIMITS.REMINDER_TIME_REGEX.test(updates.reminderTime)
          ? updates.reminderTime
          : privateInfo.reminderTime;
      const nextLockedDistractions = (
        updates.lockedDistractions ?? privateInfo.lockedDistractions
      ).slice(0, VALIDATION_LIMITS.MAX_LOCKED_DISTRACTIONS);
      const nextStrictLock = updates.strictLockEnabled ?? privateInfo.strictLockEnabled;
      const nextLockScheduleEnabled =
        updates.lockScheduleEnabled ?? privateInfo.lockScheduleEnabled;
      const nextLockWindowStart =
        updates.lockWindowStart && VALIDATION_LIMITS.REMINDER_TIME_REGEX.test(updates.lockWindowStart)
          ? updates.lockWindowStart
          : privateInfo.lockWindowStart;
      const nextLockWindowEnd =
        updates.lockWindowEnd && VALIDATION_LIMITS.REMINDER_TIME_REGEX.test(updates.lockWindowEnd)
          ? updates.lockWindowEnd
          : privateInfo.lockWindowEnd;
      const nextBrainDumpItems = (
        updates.brainDumpItems ?? privateInfo.brainDumpItems ?? []
      ).slice(0, VALIDATION_LIMITS.MAX_BRAIN_DUMP_ITEMS);
      const nextPlanTier: PlanTier =
        updates.planTier ?? (privateInfo.planTier === 'pro' ? 'pro' : 'free');
      const nextBillingCycle: BillingCycle =
        updates.billingCycle ?? (privateInfo.billingCycle === 'monthly' ? 'monthly' : 'annual');
      const nextTrialEndsAtMs =
        updates.proTrialEndsAtMs !== undefined
          ? Math.max(0, Math.round(updates.proTrialEndsAtMs))
          : privateInfo.proTrialEndsAtMs ?? 0;

      setProfile((prev) => ({
        ...prev,
        displayName: nextName,
        ringPalette: nextPalette,
      }));
      setPrivateInfo((prev) => ({
        ...prev,
        notificationsEnabled: nextNotif,
        reminderTime: nextReminder,
        lockedDistractions: nextLockedDistractions,
        strictLockEnabled: nextStrictLock,
        lockScheduleEnabled: nextLockScheduleEnabled,
        lockWindowStart: nextLockWindowStart,
        lockWindowEnd: nextLockWindowEnd,
        brainDumpItems: nextBrainDumpItems,
        planTier: nextPlanTier,
        billingCycle: nextBillingCycle,
        proTrialEndsAtMs: nextTrialEndsAtMs,
      }));

      if (user) {
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            displayName: nextName,
            ringPalette: nextPalette,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }
        try {
          await updateDoc(doc(db, 'users', user.uid, 'private', 'info'), {
            email: privateInfo.email,
            notificationsEnabled: nextNotif,
            reminderTime: nextReminder,
            lockedDistractions: nextLockedDistractions,
            strictLockEnabled: nextStrictLock,
            lockScheduleEnabled: nextLockScheduleEnabled,
            lockWindowStart: nextLockWindowStart,
            lockWindowEnd: nextLockWindowEnd,
            brainDumpItems: nextBrainDumpItems,
            planTier: nextPlanTier,
            billingCycle: nextBillingCycle,
            proTrialEndsAtMs: nextTrialEndsAtMs,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/private/info`);
        }
        if (profile.podId) {
          try {
            await updateDoc(doc(db, 'pods', profile.podId, 'members', user.uid), {
              displayName: nextName,
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Best-effort member name refresh
          }
        }
      }
    },
    [profile.displayName, profile.ringPalette, profile.podId, privateInfo, user]
  );

  const isPro = privateInfo.planTier === 'pro';

  const activateProPlan = useCallback(
    async (cycle: BillingCycle) => {
      const wasFree = privateInfo.planTier !== 'pro';
      const existingTrial = privateInfo.proTrialEndsAtMs || 0;
      const trialEndsAt =
        existingTrial > Date.now()
          ? existingTrial
          : Date.now() + 4 * 24 * 60 * 60 * 1000;

      await updateProfilePreferences({
        planTier: 'pro',
        billingCycle: cycle,
        proTrialEndsAtMs: trialEndsAt,
      });

      if (wasFree && profile.streakFreezes < VALIDATION_LIMITS.MAX_STREAK_FREEZES) {
        const boostedFreezes = Math.min(
          VALIDATION_LIMITS.MAX_STREAK_FREEZES,
          profile.streakFreezes + 2
        );
        setProfile((prev) => ({ ...prev, streakFreezes: boostedFreezes }));
        if (user) {
          try {
            await updateDoc(doc(db, 'users', user.uid), {
              xp: profile.xp,
              level: profile.level,
              currentStreak: profile.currentStreak,
              bestStreak: profile.bestStreak,
              totalDays: profile.totalDays,
              unlockedBadges: profile.unlockedBadges,
              streakFreezes: boostedFreezes,
              frozenDateKeys: profile.frozenDateKeys,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
          }
        }
      }

      pushNotification({
        id: `pro_${Date.now()}`,
        title: 'PodSync Pro Activated',
        body: 'Unlimited goals, Focus Shield Strict Mode & 84-day insights unlocked.',
        kind: 'motivation',
      });
    },
    [privateInfo.planTier, privateInfo.proTrialEndsAtMs, profile, updateProfilePreferences, user, pushNotification]
  );

  const downgradeToFree = useCallback(async () => {
    await updateProfilePreferences({
      planTier: 'free',
      proTrialEndsAtMs: 0,
    });
  }, [updateProfilePreferences]);

  const brainDumpItems: BrainDumpItem[] = useMemo(
    () => decodeBrainDumpItems(privateInfo.brainDumpItems),
    [privateInfo.brainDumpItems]
  );

  const addBrainDumpItem = useCallback(
    async (text: string) => {
      const clean = text.replace(/\s+/g, ' ').trim();
      if (!clean) return;
      const next: BrainDumpItem[] = [
        { id: `bd_${Date.now().toString(36)}`, text: clean, done: false },
        ...brainDumpItems,
      ].slice(0, VALIDATION_LIMITS.MAX_BRAIN_DUMP_ITEMS);
      await updateProfilePreferences({ brainDumpItems: encodeBrainDumpItems(next) });
    },
    [brainDumpItems, updateProfilePreferences]
  );

  const toggleBrainDumpItem = useCallback(
    async (id: string) => {
      const next = brainDumpItems.map((item) =>
        item.id === id ? { ...item, done: !item.done } : item
      );
      await updateProfilePreferences({ brainDumpItems: encodeBrainDumpItems(next) });
    },
    [brainDumpItems, updateProfilePreferences]
  );

  const removeBrainDumpItem = useCallback(
    async (id: string) => {
      const next = brainDumpItems.filter((item) => item.id !== id);
      await updateProfilePreferences({ brainDumpItems: encodeBrainDumpItems(next) });
    },
    [brainDumpItems, updateProfilePreferences]
  );

  // Streak Freeze actions
  const canUseFreezeYesterday = useMemo(
    () =>
      canFreezeYesterday(
        logsByDate,
        todayKey,
        profile.frozenDateKeys,
        profile.streakFreezes
      ),
    [logsByDate, todayKey, profile.frozenDateKeys, profile.streakFreezes]
  );

  const streakRescueStatus = useMemo(() => {
    const d = new Date(nowMs);
    const hour = d.getHours();
    const minsRemainingToday = Math.max(0, 24 * 60 - (hour * 60 + d.getMinutes()));
    const hoursLeft = Math.floor(minsRemainingToday / 60);
    const minutesLeft = minsRemainingToday % 60;
    const freezeAlreadyAppliedToday = profile.frozenDateKeys.includes(todayKey);
    const hasCompletedToday = todayFullLog.completedCount > 0;
    const atRisk =
      hour >= 19 &&
      profile.currentStreak > 0 &&
      activeHabits.length > 0 &&
      !hasCompletedToday &&
      !freezeAlreadyAppliedToday;
    const canFreezeToday =
      profile.streakFreezes > 0 && !freezeAlreadyAppliedToday && !hasCompletedToday;

    return {
      atRisk,
      hoursLeft,
      minutesLeft,
      canFreezeToday,
      freezeAlreadyAppliedToday,
      hasCompletedToday,
    };
  }, [
    nowMs,
    profile.currentStreak,
    profile.frozenDateKeys,
    profile.streakFreezes,
    todayKey,
    todayFullLog.completedCount,
    activeHabits.length,
  ]);

  const applyTodayStreakFreeze = useCallback(async () => {
    if (profile.streakFreezes <= 0 || profile.frozenDateKeys.includes(todayKey)) return;
    const nextFrozen = [...profile.frozenDateKeys, todayKey].slice(
      -VALIDATION_LIMITS.MAX_FROZEN_DAYS
    );
    const nextFreezes = Math.max(0, profile.streakFreezes - 1);
    const nextMetrics = computeRealStreakMetrics(logsByDate, todayKey, nextFrozen);

    setProfile((prev) => ({
      ...prev,
      streakFreezes: nextFreezes,
      frozenDateKeys: nextFrozen,
      currentStreak: Math.max(prev.currentStreak, nextMetrics.currentStreak),
      bestStreak: Math.max(prev.bestStreak, nextMetrics.bestStreak),
    }));

    pushNotification({
      id: `freeze_${todayKey}`,
      title: 'Today Protected with Streak Freeze',
      body: `Today (${todayKey}) is shielded. Your ${Math.max(profile.currentStreak, nextMetrics.currentStreak)}-day streak stays intact.`,
      kind: 'motivation',
    });

    if (user) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          xp: profile.xp,
          level: profile.level,
          currentStreak: Math.max(profile.currentStreak, nextMetrics.currentStreak),
          bestStreak: Math.max(profile.bestStreak, nextMetrics.bestStreak),
          totalDays: profile.totalDays,
          unlockedBadges: profile.unlockedBadges,
          streakFreezes: nextFreezes,
          frozenDateKeys: nextFrozen,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    }
  }, [todayKey, profile, logsByDate, pushNotification, user]);

  const applyStreakFreeze = useCallback(async () => {
    if (!canUseFreezeYesterday) return;
    const yesterday = addDays(todayKey, -1);
    const nextFrozen = [...profile.frozenDateKeys, yesterday].slice(
      -VALIDATION_LIMITS.MAX_FROZEN_DAYS
    );
    const nextFreezes = Math.max(0, profile.streakFreezes - 1);
    const nextMetrics = computeRealStreakMetrics(logsByDate, todayKey, nextFrozen);

    setProfile((prev) => ({
      ...prev,
      streakFreezes: nextFreezes,
      frozenDateKeys: nextFrozen,
      currentStreak: nextMetrics.currentStreak,
      bestStreak: Math.max(prev.bestStreak, nextMetrics.bestStreak),
    }));

    pushNotification({
      id: `freeze_${yesterday}`,
      title: 'Streak Freeze Applied',
      body: `Yesterday (${yesterday}) is protected. Your ${nextMetrics.currentStreak}-day streak stays intact.`,
      kind: 'motivation',
    });

    if (user) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          xp: profile.xp,
          level: profile.level,
          currentStreak: nextMetrics.currentStreak,
          bestStreak: Math.max(profile.bestStreak, nextMetrics.bestStreak),
          totalDays: profile.totalDays,
          unlockedBadges: profile.unlockedBadges,
          streakFreezes: nextFreezes,
          frozenDateKeys: nextFrozen,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    }
  }, [canUseFreezeYesterday, todayKey, profile, logsByDate, pushNotification, user]);

  const redeemStreakFreezeWithXp = useCallback(async () => {
    const cost = 150;
    if (profile.xp < cost || profile.streakFreezes >= VALIDATION_LIMITS.MAX_STREAK_FREEZES) {
      return;
    }
    const nextXp = profile.xp - cost;
    const { level: nextLevel } = computeLevelFromXp(nextXp);
    const nextFreezes = profile.streakFreezes + 1;

    setProfile((prev) => ({
      ...prev,
      xp: nextXp,
      level: nextLevel,
      streakFreezes: nextFreezes,
    }));

    if (user) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          xp: nextXp,
          level: nextLevel,
          currentStreak: profile.currentStreak,
          bestStreak: profile.bestStreak,
          totalDays: profile.totalDays,
          unlockedBadges: profile.unlockedBadges,
          streakFreezes: nextFreezes,
          frozenDateKeys: profile.frozenDateKeys,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    }
  }, [profile, user]);

  // Sync live Co-Focus presence on Pod member card
  const syncLiveCoFocus = useCallback(
    async (focusUntilMs: number, focusLabel: string) => {
      if (!user || !verifiedPodId) return;
      try {
        await updateDoc(doc(db, 'pods', verifiedPodId, 'members', user.uid), {
          focusUntilMs: Math.max(0, Math.round(focusUntilMs)),
          focusLabel: focusLabel.slice(0, VALIDATION_LIMITS.MAX_FOCUS_LABEL),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Best-effort live presence sync
      }
    },
    [user, verifiedPodId]
  );

  // Deep Work / Pomodoro Timer Controls
  const finishFocusSession = useCallback(
    (session: FocusTimerSession, elapsedMinutesOverride?: number) => {
      void syncLiveCoFocus(0, '');
      if (session.mode === 'break') {
        pushNotification({
          id: `break_${Date.now()}`,
          title: 'Break Finished',
          body: 'Ready to jump back into your next deep work block.',
          kind: 'focus',
        });
        setFocusSession(null);
        return;
      }

      const loggedMinutes = Math.max(
        1,
        Math.min(180, elapsedMinutesOverride ?? session.durationMinutes)
      );
      const targetHabit = session.habitId
        ? activeHabits.find((h) => h.id === session.habitId) || null
        : null;

      commitDailyLogMutation(
        todayKey,
        (prevLog) => {
          const nextEntries = { ...prevLog.entries };
          if (targetHabit) {
            const current = Number(nextEntries[targetHabit.id] || 0);
            const unitLower = targetHabit.unit.toLowerCase();
            let delta = targetHabit.step;
            if (unitLower === 'min' || unitLower === 'mins' || unitLower === 'minutes') {
              delta = loggedMinutes;
            } else if (unitLower === 'h' || unitLower === 'hr' || unitLower === 'hrs') {
              delta = Number((loggedMinutes / 60).toFixed(2));
            }
            nextEntries[targetHabit.id] = Math.min(
              targetHabit.target * 1.5,
              Number((current + delta).toFixed(2))
            );
          }
          return {
            ...prevLog,
            entries: nextEntries,
            focusMinutes: Math.min(1440, (prevLog.focusMinutes || 0) + loggedMinutes),
          };
        },
        loggedMinutes >= 15 ? 20 : 10,
        true
      );

      pushNotification({
        id: `focus_${Date.now()}`,
        title: `Focus Session Complete (${loggedMinutes}m)`,
        body: targetHabit
          ? `Logged ${loggedMinutes}m deep work to "${targetHabit.title}".`
          : `Logged ${loggedMinutes}m of deep work for today.`,
        kind: 'focus',
      });
      void postPodActivity(
        'focus',
        '⏱',
        targetHabit
          ? `Finished ${loggedMinutes}m focus on ${targetHabit.title}`
          : `Finished ${loggedMinutes}m deep work session`
      );
      setFocusSession(null);
    },
    [activeHabits, commitDailyLogMutation, postPodActivity, pushNotification, syncLiveCoFocus, todayKey]
  );

  const startFocusTimer = useCallback(
    (habit: HabitGoal | null, durationMinutes = 25, mode: 'focus' | 'break' = 'focus') => {
      const clampedMins = Math.max(1, Math.min(120, Math.round(durationMinutes)));
      const label = habit ? habit.title : mode === 'break' ? 'Recovery Break' : 'Deep Work Block';
      setFocusSession({
        habitId: habit ? habit.id : null,
        habitTitle: label,
        durationMinutes: clampedMins,
        mode,
        remainingSeconds: clampedMins * 60,
        running: true,
        startedAtMs: Date.now(),
      });
      if (mode === 'focus') {
        void syncLiveCoFocus(Date.now() + clampedMins * 60 * 1000, label);
      }
    },
    [syncLiveCoFocus]
  );

  const toggleFocusTimerPause = useCallback(() => {
    setFocusSession((prev) => {
      if (!prev) return null;
      const nextRunning = !prev.running;
      if (prev.mode === 'focus') {
        void syncLiveCoFocus(
          nextRunning ? Date.now() + prev.remainingSeconds * 1000 : 0,
          nextRunning ? prev.habitTitle : ''
        );
      }
      return {
        ...prev,
        running: nextRunning,
        startedAtMs: nextRunning ? Date.now() : null,
      };
    });
  }, [syncLiveCoFocus]);

  const resetFocusTimer = useCallback(() => {
    void syncLiveCoFocus(0, '');
    setFocusSession((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        remainingSeconds: prev.durationMinutes * 60,
        running: false,
        startedAtMs: null,
      };
    });
  }, [syncLiveCoFocus]);

  const completeFocusTimerNow = useCallback(() => {
    if (!focusSession) return;
    const elapsedSeconds = Math.max(
      60,
      focusSession.durationMinutes * 60 - focusSession.remainingSeconds
    );
    const elapsedMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
    finishFocusSession(focusSession, elapsedMinutes);
  }, [focusSession, finishFocusSession]);

  const dismissFocusTimer = useCallback(() => {
    void syncLiveCoFocus(0, '');
    setFocusSession(null);
  }, [syncLiveCoFocus]);

  // 1-second timer tick while a Deep Work session is actively running
  useEffect(() => {
    if (!focusSession?.running) return;
    const timer = window.setInterval(() => {
      setFocusSession((prev) => {
        if (!prev || !prev.running) return prev;
        if (prev.remainingSeconds <= 1) {
          window.setTimeout(() => finishFocusSession(prev), 0);
          return { ...prev, remainingSeconds: 0, running: false, startedAtMs: null };
        }
        return {
          ...prev,
          remainingSeconds: prev.remainingSeconds - 1,
          startedAtMs: Date.now(),
        };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [focusSession?.running, finishFocusSession]);

  // Distraction Lock computed state based on Today's Important Tasks + Scheduled Work Window
  const todayLogEntries = useMemo(() => logsByDate[todayKey]?.entries || {}, [logsByDate, todayKey]);
  const importantHabits = useMemo(
    () => activeHabits.filter((h) => h.isImportant),
    [activeHabits]
  );
  const gateHabits = useMemo(
    () => (importantHabits.length > 0 ? importantHabits : activeHabits),
    [importantHabits, activeHabits]
  );
  const pendingImportantHabits = useMemo(
    () =>
      gateHabits.filter(
        (h) => !isHabitRestDay(h, todayKey) && Number(todayLogEntries[h.id] || 0) < h.target
      ),
    [gateHabits, todayKey, todayLogEntries]
  );
  const isScheduleLocked = useMemo(
    () =>
      isWithinLockSchedule(
        nowMs,
        privateInfo.lockScheduleEnabled,
        privateInfo.lockWindowStart,
        privateInfo.lockWindowEnd
      ),
    [
      nowMs,
      privateInfo.lockScheduleEnabled,
      privateInfo.lockWindowStart,
      privateInfo.lockWindowEnd,
    ]
  );
  const isFocusTimerLocked = Boolean(
    focusSession && focusSession.running && focusSession.mode === 'focus'
  );
  const isDistractionsUnlocked =
    !isScheduleLocked &&
    !isFocusTimerLocked &&
    gateHabits.length > 0 &&
    pendingImportantHabits.length === 0;

  const toggleDistractionLock = useCallback(
    async (idOrEntry: string) => {
      const current = privateInfo.lockedDistractions || [];
      const exists = current.includes(idOrEntry);
      const next = exists
        ? current.filter((x) => x !== idOrEntry)
        : [...current, idOrEntry].slice(0, VALIDATION_LIMITS.MAX_LOCKED_DISTRACTIONS);
      await updateProfilePreferences({ lockedDistractions: next });
    },
    [privateInfo.lockedDistractions, updateProfilePreferences]
  );

  const addCustomDistraction = useCallback(
    async (name: string, url: string): Promise<{ ok: boolean; error?: string }> => {
      const serialized = serializeCustomDistraction(name, url);
      if (!serialized) {
        return { ok: false, error: 'Enter a valid app name and URL (e.g. facebook.com).' };
      }
      const current = privateInfo.lockedDistractions || [];
      if (current.includes(serialized)) {
        return { ok: false, error: 'This distraction is already in your lock list.' };
      }
      if (current.length >= VALIDATION_LIMITS.MAX_LOCKED_DISTRACTIONS) {
        return { ok: false, error: 'Maximum of 20 locked apps reached.' };
      }
      await updateProfilePreferences({ lockedDistractions: [...current, serialized] });
      return { ok: true };
    },
    [privateInfo.lockedDistractions, updateProfilePreferences]
  );

  const sendTestNotification = useCallback(async () => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // ignore
      }
    }
    const nextPending = pendingImportantHabits[0] || activeHabits[0];
    const body = nextPending
      ? `${nextPending.title} · ${getGoalTimerStatus(nextPending, Date.now(), todayKey, false).goalRemainingText} (Daily due ${nextPending.dailyDeadlineTime})`
      : 'Create a productivity goal with a 10-day timer to receive daily deadline alerts.';
    pushNotification({
      id: `test_${Date.now()}`,
      title: 'Daily Deadline Reminder',
      body,
      kind: 'deadline',
    });
  }, [pendingImportantHabits, activeHabits, todayKey, pushNotification]);

  // Live 30s ticker for countdown timers and daily deadline notifications
  useEffect(() => {
    const checkDeadlines = () => {
      const now = Date.now();
      setNowMs(now);

      if (!privateInfo.notificationsEnabled || activeHabits.length === 0) return;

      const d = new Date(now);
      const nowMins = d.getHours() * 60 + d.getMinutes();

      let sentMap: Record<string, boolean> = {};
      try {
        sentMap = JSON.parse(localStorage.getItem(SENT_NOTIFS_STORAGE_KEY) || '{}');
      } catch {
        sentMap = {};
      }
      let updatedSent = false;

      for (const habit of activeHabits) {
        if (isHabitRestDay(habit, todayKey)) continue;
        const val = Number(todayLogEntries[habit.id] || 0);
        if (val >= habit.target) continue;

        const [dh, dm] = (habit.dailyDeadlineTime || '20:00').split(':').map(Number);
        const deadlineMins = (dh || 20) * 60 + (dm || 0);
        const minsUntil = deadlineMins - nowMins;
        const timer = getGoalTimerStatus(habit, now, todayKey, false);

        if (minsUntil > 0 && minsUntil <= 60) {
          const key = `${todayKey}:${habit.id}:1h`;
          if (!sentMap[key]) {
            sentMap[key] = true;
            updatedSent = true;
            pushNotification({
              id: key,
              habitId: habit.id,
              title: `${habit.title} due in ${minsUntil}m`,
              body: `Day ${timer.dayNumber}/${timer.totalDays} (${timer.goalRemainingText}). Finish before ${habit.dailyDeadlineTime} to stay on track.`,
              kind: 'deadline',
            });
          }
        }

        if (minsUntil <= 0 && minsUntil >= -15) {
          const key = `${todayKey}:${habit.id}:due`;
          if (!sentMap[key]) {
            sentMap[key] = true;
            updatedSent = true;
            pushNotification({
              id: key,
              habitId: habit.id,
              title: `Daily deadline: ${habit.title}`,
              body: `Day ${timer.dayNumber}/${timer.totalDays} · Complete ${habit.title} now${habit.isImportant ? ' to unlock distracted apps' : ''}.`,
              kind: 'deadline',
            });
          }
        }
      }

      if (
        d.getHours() >= 20 &&
        profile.currentStreak > 0 &&
        todayFullLog.completedCount === 0 &&
        !profile.frozenDateKeys.includes(todayKey)
      ) {
        const rescueKey = `${todayKey}:streak-rescue`;
        if (!sentMap[rescueKey]) {
          sentMap[rescueKey] = true;
          updatedSent = true;
          const minsLeft = Math.max(0, 24 * 60 - nowMins);
          const hrsLeft = Math.floor(minsLeft / 60);
          const remMins = minsLeft % 60;
          pushNotification({
            id: rescueKey,
            title: `Protect your ${profile.currentStreak}-day streak`,
            body: `${hrsLeft}h ${remMins}m left before midnight. Complete 1 goal or use a Streak Freeze for today.`,
            kind: 'deadline',
          });
        }
      }

      if (updatedSent) {
        try {
          localStorage.setItem(SENT_NOTIFS_STORAGE_KEY, JSON.stringify(sentMap));
        } catch {
          // ignore
        }
      }
    };

    checkDeadlines();
    const interval = window.setInterval(checkDeadlines, 30000);
    return () => window.clearInterval(interval);
  }, [
    activeHabits,
    todayLogEntries,
    privateInfo.notificationsEnabled,
    todayKey,
    pushNotification,
    profile.currentStreak,
    profile.frozenDateKeys,
    todayFullLog.completedCount,
  ]);

  const startPodSprint = useCallback(
    async (input: { title: string; days: number; targetPercent: number; stake?: string }) => {
      if (!user || !profile.podId) {
        return { ok: false, error: 'Pair with a pod partner first to launch a shared sprint.' };
      }
      const cleanTitle = input.title.trim().slice(0, 48) || '10-Day Focus Sprint';
      const cleanDays = Math.max(1, Math.min(365, Math.round(input.days || 10)));
      const cleanTarget = Math.max(1, Math.min(100, Math.round(input.targetPercent || 80)));
      const cleanStake = (input.stake || '').trim().slice(0, VALIDATION_LIMITS.MAX_SPRINT_STAKE);

      try {
        await updateDoc(doc(db, 'pods', profile.podId), {
          sprintTitle: cleanTitle,
          sprintDays: cleanDays,
          sprintStartKey: todayKey,
          sprintTargetPercent: cleanTarget,
          sprintStake: cleanStake,
          updatedAt: serverTimestamp(),
        });
        setPod((prev) =>
          prev
            ? {
                ...prev,
                sprintTitle: cleanTitle,
                sprintDays: cleanDays,
                sprintStartKey: todayKey,
                sprintTargetPercent: cleanTarget,
                sprintStake: cleanStake,
              }
            : prev
        );
        void postPodActivity('challenge', '🏆', `Started "${cleanTitle}" (${cleanDays}d · ${cleanTarget}%)`);
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `pods/${profile.podId}`);
      }
    },
    [user, profile.podId, todayKey, postPodActivity]
  );

  const sendPartnerNudge = useCallback(
    async (rawMessage: string): Promise<{ ok: boolean; error?: string }> => {
      if (!user || !profile.podId || !partner) {
        return { ok: false, error: 'Pair with a partner to send accountability nudges.' };
      }
      const cleanMsg =
        rawMessage.trim().slice(0, VALIDATION_LIMITS.MAX_NUDGE_MESSAGE) ||
        'Quick check-in: stay locked in before your daily deadline!';
      const now = Date.now();
      try {
        await updateDoc(doc(db, 'pods', profile.podId, 'members', partner.uid), {
          nudgeMessage: cleanMsg,
          nudgeFromName: profile.displayName.slice(0, VALIDATION_LIMITS.MAX_DISPLAY_NAME),
          nudgeAtMs: now,
          updatedAt: serverTimestamp(),
        });
        void postPodActivity('nudge', '⚡', cleanMsg);
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `pods/${profile.podId}/members/${partner.uid}`);
      }
    },
    [user, profile.podId, profile.displayName, partner, postPodActivity]
  );

  const sendPartnerReaction = useCallback(
    async (emoji: string, label: string): Promise<{ ok: boolean; error?: string }> => {
      if (!user || !profile.podId || !partner) {
        return { ok: false, error: 'Pair with a partner to send live reactions.' };
      }
      const cleanMsg = `${emoji} ${label}`.trim().slice(0, VALIDATION_LIMITS.MAX_NUDGE_MESSAGE);
      const now = Date.now();
      try {
        await updateDoc(doc(db, 'pods', profile.podId, 'members', partner.uid), {
          nudgeMessage: cleanMsg,
          nudgeFromName: profile.displayName.slice(0, VALIDATION_LIMITS.MAX_DISPLAY_NAME),
          nudgeAtMs: now,
          updatedAt: serverTimestamp(),
        });
        await postPodActivity('cheer', emoji, label);
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `pods/${profile.podId}/members/${partner.uid}`);
      }
    },
    [user, profile.podId, profile.displayName, partner, postPodActivity]
  );

  const dismissNudgeInboxItem = useCallback((id: string) => {
    setNudgeInbox((prev) => {
      const next = prev.filter((item) => item.id !== id);
      try {
        localStorage.setItem(NUDGE_INBOX_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const createPod = useCallback(
    async (podName?: string): Promise<{ ok: boolean; inviteCode?: string; error?: string }> => {
      if (!user) {
        return {
          ok: false,
          error: 'Sign in with Google first to create a live shareable pod code.',
        };
      }
      if (pod && profile.podId) {
        return { ok: true, inviteCode: pod.inviteCode };
      }

      const cleanName =
        (podName || `${profile.displayName}'s Pod`)
          .trim()
          .slice(0, VALIDATION_LIMITS.MAX_POD_NAME) || 'Our Pod';
      const inviteCode = generateInviteCode(6);
      const podId = `pod_${Date.now().toString(36)}`;

      const batch = writeBatch(db);
      const podRef = doc(db, 'pods', podId);
      const memberRef = doc(db, 'pods', podId, 'members', user.uid);
      const inviteRef = doc(db, 'podInvites', inviteCode);
      const userRef = doc(db, 'users', user.uid);

      const todayEntries = logsByDate[todayKey]?.entries || {};
      const todayStats = computeLogStats(activeHabits, todayEntries);
      const highlights = activeHabits.slice(0, 8).map((h) =>
        `${h.title}: ${formatHabitValue(todayEntries[h.id] || 0, h.unit)}`.slice(0, 80)
      );

      batch.set(podRef, {
        podId,
        name: cleanName,
        inviteCode,
        ownerId: user.uid,
        memberCount: 1,
        currentStreak: profile.currentStreak,
        bestStreak: profile.bestStreak,
        totalDays: profile.totalDays,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(memberRef, {
        uid: user.uid,
        displayName:
          profile.displayName.slice(0, VALIDATION_LIMITS.MAX_DISPLAY_NAME) || 'Explorer',
        todayPercent: todayStats.percent,
        completedCount: todayStats.completedCount,
        totalGoals: todayStats.totalGoals,
        currentStreak: profile.currentStreak,
        highlights,
        lastDateKey: todayKey,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(inviteRef, {
        inviteCode,
        podId,
        ownerId: user.uid,
        ownerName:
          profile.displayName.slice(0, VALIDATION_LIMITS.MAX_DISPLAY_NAME) || 'Explorer',
        podName: cleanName,
        createdAt: serverTimestamp(),
      });
      batch.update(userRef, {
        podId,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        setPod({
          podId,
          name: cleanName,
          inviteCode,
          ownerId: user.uid,
          memberCount: 1,
          currentStreak: profile.currentStreak,
          bestStreak: profile.bestStreak,
          totalDays: profile.totalDays,
        });
        setVerifiedPodId(podId);
        setProfile((prev) => ({ ...prev, podId }));
        return { ok: true, inviteCode };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `pods/${podId}`);
      }
    },
    [user, pod, profile, activeHabits, logsByDate, todayKey]
  );

  const lookupPodInvite = useCallback(
    async (
      rawCode: string
    ): Promise<{ ok: boolean; invite?: PodInvitePreview; error?: string }> => {
      const code = rawCode.trim().toUpperCase();
      if (!/^[A-Z0-9-]{6,16}$/.test(code)) {
        return { ok: false, error: 'Enter a valid 6-character pod code.' };
      }
      if (!user) {
        return { ok: false, error: 'Sign in with Google first to look up and join this pod.' };
      }

      let inviteSnap;
      try {
        inviteSnap = await getDoc(doc(db, 'podInvites', code));
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `podInvites/${code}`);
      }

      if (!inviteSnap.exists()) {
        return { ok: false, error: 'No pod found with that invite code.' };
      }

      const d = inviteSnap.data() as {
        inviteCode: string;
        podId: string;
        ownerId: string;
        ownerName?: string;
        podName?: string;
      };
      if (d.ownerId === user.uid) {
        return { ok: false, error: 'That is your own pod code. Share it with your partner!' };
      }
      return {
        ok: true,
        invite: {
          inviteCode: d.inviteCode,
          podId: d.podId,
          ownerId: d.ownerId,
          ownerName: d.ownerName || 'Your partner',
          podName: d.podName || 'Shared Pod',
        },
      };
    },
    [user]
  );

  const joinPodByCode = useCallback(
    async (rawCode: string): Promise<{ ok: boolean; error?: string }> => {
      const code = rawCode.trim().toUpperCase();
      if (!/^[A-Z0-9-]{6,16}$/.test(code)) {
        return { ok: false, error: 'Enter a valid 6–16 character pod invite code.' };
      }
      if (!user) {
        return { ok: false, error: 'Sign in with Google first to join a live shared pod.' };
      }

      let inviteSnap;
      try {
        inviteSnap = await getDoc(doc(db, 'podInvites', code));
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `podInvites/${code}`);
      }

      if (!inviteSnap.exists()) {
        return { ok: false, error: 'No pod found with that invite code.' };
      }
      const { podId } = inviteSnap.data() as { podId: string };

      // Check own member summary first (allowed by isOwner(memberId) without requiring prior membership)
      let alreadyMember = false;
      try {
        const selfMemberSnap = await getDoc(doc(db, 'pods', podId, 'members', user.uid));
        alreadyMember = selfMemberSnap.exists();
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `pods/${podId}/members/${user.uid}`);
      }

      if (alreadyMember) {
        try {
          if (profile.podId !== podId) {
            await updateDoc(doc(db, 'users', user.uid), {
              podId,
              updatedAt: serverTimestamp(),
            });
          }
          const existingPodSnap = await getDoc(doc(db, 'pods', podId));
          if (existingPodSnap.exists()) {
            setPod(existingPodSnap.data() as PodInfo);
            setVerifiedPodId(podId);
            setProfile((prev) => ({ ...prev, podId }));
            return { ok: true };
          }
          return { ok: false, error: 'Pod no longer exists.' };
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `pods/${podId}`);
        }
      }

      // Leave previous pod cleanly if user is moving to a different pod
      if (profile.podId && profile.podId !== podId) {
        try {
          const oldMemberSnap = await getDoc(doc(db, 'pods', profile.podId, 'members', user.uid));
          if (oldMemberSnap.exists()) {
            const leaveBatch = writeBatch(db);
            leaveBatch.delete(doc(db, 'pods', profile.podId, 'members', user.uid));
            leaveBatch.update(doc(db, 'pods', profile.podId), {
              memberCount: increment(-1),
              updatedAt: serverTimestamp(),
            });
            leaveBatch.update(doc(db, 'users', user.uid), {
              podId: '',
              updatedAt: serverTimestamp(),
            });
            await leaveBatch.commit();
          }
        } catch {
          // Proceed cleanly if prior pod is already gone
        }
      }

      const todayEntries = logsByDate[todayKey]?.entries || {};
      const todayStats = computeLogStats(activeHabits, todayEntries);
      const highlights = activeHabits.slice(0, 8).map((h) =>
        `${h.title}: ${formatHabitValue(todayEntries[h.id] || 0, h.unit)}`.slice(0, 80)
      );

      // Atomically add member, increment pod memberCount (rules enforce memberCount < 2), and set user.podId
      const batch = writeBatch(db);
      batch.set(doc(db, 'pods', podId, 'members', user.uid), {
        uid: user.uid,
        displayName:
          profile.displayName.slice(0, VALIDATION_LIMITS.MAX_DISPLAY_NAME) || 'Explorer',
        todayPercent: todayStats.percent,
        completedCount: todayStats.completedCount,
        totalGoals: todayStats.totalGoals,
        currentStreak: profile.currentStreak,
        highlights,
        lastDateKey: todayKey,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'pods', podId), {
        memberCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'users', user.uid), {
        podId,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        const refreshedPodSnap = await getDoc(doc(db, 'pods', podId));
        if (refreshedPodSnap.exists()) {
          setPod(refreshedPodSnap.data() as PodInfo);
        }
        const nextBadges = profile.unlockedBadges.includes('pod-sync')
          ? profile.unlockedBadges
          : [...profile.unlockedBadges, 'pod-sync'].slice(0, VALIDATION_LIMITS.MAX_BADGES);
        setVerifiedPodId(podId);
        setProfile((prev) => ({ ...prev, podId, unlockedBadges: nextBadges }));
        return { ok: true };
      } catch (err) {
        const codeStr =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (
          codeStr === 'permission-denied' ||
          codeStr === 'not-found' ||
          codeStr === 'failed-precondition'
        ) {
          return {
            ok: false,
            error: 'This partner pod is already full (2/2 members) or no longer available.',
          };
        }
        handleFirestoreError(err, OperationType.WRITE, `pods/${podId}`);
      }
    },
    [
      user,
      activeHabits,
      logsByDate,
      profile.podId,
      profile.displayName,
      profile.currentStreak,
      profile.unlockedBadges,
      todayKey,
    ]
  );

  const leavePod = useCallback(async () => {
    const currentPodId = profile.podId;
    if (!currentPodId) return;

    if (!user) {
      setVerifiedPodId('');
      setPod(null);
      setPodMembers([]);
      setPartner(null);
      setProfile((prev) => ({ ...prev, podId: '' }));
      return;
    }

    try {
      const memberSnap = await getDoc(doc(db, 'pods', currentPodId, 'members', user.uid));
      if (!memberSnap.exists()) {
        await updateDoc(doc(db, 'users', user.uid), {
          podId: '',
          updatedAt: serverTimestamp(),
        });
      } else {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'pods', currentPodId, 'members', user.uid));
        batch.update(doc(db, 'pods', currentPodId), {
          memberCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'users', user.uid), {
          podId: '',
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      }
      setVerifiedPodId('');
      setPod(null);
      setPodMembers([]);
      setPartner(null);
      setProfile((prev) => ({ ...prev, podId: '' }));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `pods/${currentPodId}`);
    }
  }, [profile.podId, user]);

  return {
    nowMs,
    authReady,
    user,
    cloudLoading,
    authError,
    profile,
    privateInfo,
    habits,
    activeHabits,
    importantHabits,
    pendingImportantHabits,
    isScheduleLocked,
    isFocusTimerLocked,
    isDistractionsUnlocked,
    activeAlerts,
    dismissAlert,
    sendTestNotification,
    logsByDate,
    selectedLog,
    todayFullLog,
    brainDumpItems,
    yesterdayPercent,
    todayKey,
    selectedDateKey,
    setSelectedDateKey,
    pod,
    podMembers,
    partner,
    podActivities,
    nudgeInbox,
    dismissNudgeInboxItem,
    darkMode,
    setDarkMode,
    focusSession,
    startFocusTimer,
    toggleFocusTimerPause,
    resetFocusTimer,
    completeFocusTimerNow,
    dismissFocusTimer,
    streakPopup,
    setStreakPopup,
    canUseFreezeYesterday,
    streakRescueStatus,
    applyStreakFreeze,
    applyTodayStreakFreeze,
    redeemStreakFreezeWithXp,
    signInWithGoogle,
    signOutUser,
    logHabitValue,
    nudgeHabit,
    toggleSubtask,
    saveDailyReflection,
    recordUrgeResisted,
    reportEmergencyBypass,
    addBrainDumpItem,
    toggleBrainDumpItem,
    removeBrainDumpItem,
    saveHabitGoal,
    archiveHabitGoal,
    applyPresetGoals,
    updateProfilePreferences,
    isPro,
    activateProPlan,
    downgradeToFree,
    toggleDistractionLock,
    addCustomDistraction,
    startPodSprint,
    sendPartnerNudge,
    sendPartnerReaction,
    createPod,
    lookupPodInvite,
    joinPodByCode,
    leavePod,
  };
}
