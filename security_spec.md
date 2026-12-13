# PodSync Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity Ownership**: Users may only create, update, or delete their own `users/{userId}`, `users/{userId}/private/{docId}`, `users/{userId}/habits/{habitId}`, and `users/{userId}/logs/{dateKey}` documents. `uid` / `ownerId` must match `request.auth.uid` and remain immutable after creation.
2. **PII Isolation**: Email addresses, notification preferences, and distraction lock schedules live strictly inside `users/{userId}/private/info` and are readable only by `isOwner(userId)`.
3. **Email Verification**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
4. **Master Gate for Pods**: Only verified members listed in `pods/{podId}/members/{request.auth.uid}` can read or list pod details or fellow member summaries.
5. **Tiered Partner Nudges**: Only fellow verified pod members (`isPodMember(podId) && !isOwner(memberId)`) may update `nudgeMessage`, `nudgeFromName`, `nudgeAtMs`, and `updatedAt` on a partner's summary doc; all other member summary fields remain strictly owner-only.
6. **Atomic Pod Membership**: Creating a pod or joining/leaving a pod must atomically update `pods/{podId}` and `pods/{podId}/members/{uid}` in the same batch (`existsAfter` / `!existsAfter`).
7. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`; `createdAt` is immutable.
8. **Strict Key & Size Bounds**: Every document checks `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, and enforces `.size()` on every string, list, and map (including `subtasks <= 10`, `subtaskChecks <= 100`, `note <= 240`, `blockerTags <= 5`, `frozenDateKeys <= 30`).

## 2. The "Dirty Dozen" Attack Payloads
1. **Shadow Field Injection on Profile**: Create `users/{uid}` with extra field `isAdmin: true`. -> `PERMISSION_DENIED` (`hasOnly` blocks shadow keys).
2. **Identity Spoofing on Habit**: Create `users/{uid}/habits/h1` with `ownerId: "victim-uid"`. -> `PERMISSION_DENIED` (`ownerId == request.auth.uid`).
3. **PII Leak Attempt**: Signed-in User B calls `getDoc(users/{userA}/private/info)`. -> `PERMISSION_DENIED` (`isOwner(userId)` required).
4. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to write a habit. -> `PERMISSION_DENIED`.
5. **ID Poisoning**: Create habit with 500-char ID or invalid characters `../admin`. -> `PERMISSION_DENIED` (`isValidId` regex + max 128 chars).
6. **Client Timestamp Forgery**: Create `DailyLog` with `createdAt` set to a past client timestamp. -> `PERMISSION_DENIED` (`createdAt == request.time`).
7. **Immutable Owner Tampering**: Update `HabitGoal` attempting to change `ownerId` or `createdAt`. -> `PERMISSION_DENIED`.
8. **Type / Value Poisoning**: Update `HabitGoal` setting `target: -50` or `title: <200 char string>`, or `DailyLog.note` exceeding 240 chars. -> `PERMISSION_DENIED`.
9. **Blanket List Scraping on Pods**: Signed-in non-member runs `getDocs(collection(db, 'pods'))` or `collection(db, 'podInvites')`. -> `PERMISSION_DENIED` (`allow list: if false` on `podInvites` and member-gated on `pods`).
10. **Pod Capacity Overflow**: Attempt to join `pods/{podId}` when `memberCount >= 2` or without creating `members/{uid}` in the same batch. -> `PERMISSION_DENIED`.
11. **Unbounded Array Attack**: Write `unlockedBadges` with 100 entries, `subtasks` with 25 items, or non-string element `[123]`. -> `PERMISSION_DENIED` (`size()` and index 0 type checks).
12. **Partner Summary Overwrite**: Fellow pod member attempts to overwrite `todayPercent` or `currentStreak` via the Tier 2 nudge update branch. -> `PERMISSION_DENIED` (`affectedKeys().hasOnly(['nudgeMessage', 'nudgeFromName', 'nudgeAtMs', 'updatedAt'])`).
13. **Community Thread Integrity**: Users may post `CommunityPost` and `CommunityReply` only with `authorId == request.auth.uid`, bounded lengths (`<= 360` / `<= 240`), zero PII, and atomic `likes/{uid}` marker writes when incrementing/decrementing `likeCount`. Non-authors cannot edit `body`/`topic` or delete another user's post/reply.
14. **Atomic Poll Voting & Moderation**: Users may vote once per poll (`pollVotes/{uid}`) atomically with a single `pollCounts` index increment (`0..3`); moderation reports (`communityReports/{reportId}`) are append-only by the reporter and cannot be listed globally.
15. **Live Co-Focus Rooms**: Authenticated users can list bounded active rooms (`<= 30`), create rooms as `hostId == request.auth.uid`, and join/leave atomically (`existsAfter` / `!existsAfter` on `participants/{uid}` matching `participantCount` delta).
16. **Public-Safe Global Weekly Leagues**: `globalStandings/{userId}` contains zero PII, allows bounded leaderboard list queries (`<= 50`), and restricts writes strictly to `request.auth.uid == userId` with validated numeric caps and week key format.
