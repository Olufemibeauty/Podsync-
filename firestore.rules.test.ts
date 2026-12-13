/**
 * Phase 0 Payload-First Security Test Specification for firestore.rules.
 * Designed for verification against @firebase/rules-unit-testing when running emulator tests.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'get' | 'list';
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Profile',
    collectionPath: 'users/userA',
    operation: 'create',
    payload: { uid: 'userA', displayName: 'Attacker', isAdmin: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Identity Spoofing on Habit',
    collectionPath: 'users/userA/habits/habit1',
    operation: 'create',
    payload: { ownerId: 'userB', title: 'Sleep', target: 8 },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-User PII Read Attempt',
    collectionPath: 'users/userA/private/info',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified Email Write Attempt',
    collectionPath: 'users/userA/habits/habit1',
    operation: 'create',
    payload: { ownerId: 'userA', title: 'Steps', target: 8000 },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Path Variable ID Poisoning',
    collectionPath: `users/userA/habits/${'x'.repeat(200)}`,
    operation: 'create',
    payload: { ownerId: 'userA', title: 'Poison' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Client Timestamp Forgery',
    collectionPath: 'users/userA/logs/2026-12-11',
    operation: 'create',
    payload: { ownerId: 'userA', dateKey: '2026-12-11', createdAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Immutable Field Mutation on Update',
    collectionPath: 'users/userA/habits/habit1',
    operation: 'update',
    payload: { ownerId: 'userB', title: 'Hijacked' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Negative Target Value Poisoning',
    collectionPath: 'users/userA/habits/habit1',
    operation: 'update',
    payload: { target: -10 },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Blanket Pod Invites List Scraping',
    collectionPath: 'podInvites',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Non-Atomic Pod Join Without Member Doc',
    collectionPath: 'pods/pod123',
    operation: 'update',
    payload: { memberCount: 2 },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unbounded Array Attack on Badges',
    collectionPath: 'users/userA',
    operation: 'update',
    payload: { unlockedBadges: Array.from({ length: 30 }, (_, i) => `badge_${i}`) },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unbounded Map Attack on DailyLog',
    collectionPath: 'users/userA/logs/2026-12-11',
    operation: 'create',
    payload: {
      ownerId: 'userA',
      dateKey: '2026-12-11',
      entries: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`h_${i}`, 1])),
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
