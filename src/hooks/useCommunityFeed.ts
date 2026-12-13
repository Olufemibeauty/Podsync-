import { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { computeLevelFromXp } from '../lib/gamification';
import {
  CoFocusParticipant,
  CoFocusRoom,
  CoFocusTopic,
  CommunityPost,
  CommunityReply,
  CommunityReportReason,
  CommunityTopic,
  UserProfile,
  VALIDATION_LIMITS,
} from '../types/habit';

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function useCommunityFeed(user: User | null, profile: UserProfile) {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(user));
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [repliesByPostId, setRepliesByPostId] = useState<Record<string, CommunityReply[]>>({});
  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(() => new Set());
  const [votedPolls, setVotedPolls] = useState<Record<string, number>>({});
  const [mutedUserIds, setMutedUserIds] = useState<Set<string>>(() => new Set());
  const [hiddenPostIds, setHiddenPostIds] = useState<Set<string>>(() => new Set());

  const [coFocusRooms, setCoFocusRooms] = useState<CoFocusRoom[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [roomParticipants, setRoomParticipants] = useState<CoFocusParticipant[]>([]);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const uid = user?.uid || '';

  useEffect(() => {
    if (!uid) {
      setLikedPostIds(new Set());
      setVotedPolls({});
      setMutedUserIds(new Set());
      setHiddenPostIds(new Set());
      return;
    }
    try {
      const rawLikes = localStorage.getItem(`podsync_liked_posts_${uid}`);
      if (rawLikes) {
        const parsed = JSON.parse(rawLikes);
        if (Array.isArray(parsed)) {
          setLikedPostIds(new Set(parsed.filter((x): x is string => typeof x === 'string')));
        }
      }
      const rawVotes = localStorage.getItem(`podsync_poll_votes_${uid}`);
      if (rawVotes) {
        const parsed = JSON.parse(rawVotes);
        if (parsed && typeof parsed === 'object') {
          setVotedPolls(parsed as Record<string, number>);
        }
      }
      const rawMuted = localStorage.getItem(`podsync_muted_users_${uid}`);
      if (rawMuted) {
        const parsed = JSON.parse(rawMuted);
        if (Array.isArray(parsed)) {
          setMutedUserIds(new Set(parsed.filter((x): x is string => typeof x === 'string')));
        }
      }
      const rawHidden = localStorage.getItem(`podsync_hidden_posts_${uid}`);
      if (rawHidden) {
        const parsed = JSON.parse(rawHidden);
        if (Array.isArray(parsed)) {
          setHiddenPostIds(new Set(parsed.filter((x): x is string => typeof x === 'string')));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [uid]);

  const persistLikes = useCallback(
    (next: Set<string>) => {
      setLikedPostIds(next);
      if (!uid) return;
      try {
        localStorage.setItem(
          `podsync_liked_posts_${uid}`,
          JSON.stringify(Array.from(next).slice(-200))
        );
      } catch {
        // ignore
      }
    },
    [uid]
  );

  const persistPollVote = useCallback(
    (postId: string, optionIndex: number) => {
      setVotedPolls((prev) => {
        const next = { ...prev, [postId]: optionIndex };
        if (uid) {
          try {
            localStorage.setItem(`podsync_poll_votes_${uid}`, JSON.stringify(next));
          } catch {
            // ignore
          }
        }
        return next;
      });
    },
    [uid]
  );

  // Live Threads Feed (all app users)
  useEffect(() => {
    if (!user) {
      setPosts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, 'communityPosts'),
      orderBy('createdAtMs', 'desc'),
      limit(45)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const nextPosts: CommunityPost[] = snap.docs.map((d) => {
          const data = d.data();
          const topic =
            data.topic === 'tips' ||
            data.topic === 'focus' ||
            data.topic === 'wins' ||
            data.topic === 'chat'
              ? data.topic
              : 'chat';
          const pollOptions = Array.isArray(data.pollOptions)
            ? data.pollOptions.filter((x): x is string => typeof x === 'string').slice(0, 4)
            : undefined;
          const pollCounts = Array.isArray(data.pollCounts)
            ? data.pollCounts.map((n) => Math.max(0, Number(n) || 0))
            : undefined;
          return {
            id: d.id,
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || 'Member'),
            authorLevel: Math.max(1, Number(data.authorLevel) || 1),
            authorStreak: Math.max(0, Number(data.authorStreak) || 0),
            topic,
            body: String(data.body || ''),
            likeCount: Math.max(0, Number(data.likeCount) || 0),
            replyCount: Math.max(0, Number(data.replyCount) || 0),
            pollOptions: pollOptions && pollOptions.length >= 2 ? pollOptions : undefined,
            pollCounts:
              pollOptions && pollCounts && pollCounts.length === pollOptions.length
                ? pollCounts
                : undefined,
            shareBadge:
              typeof data.shareBadge === 'string' && data.shareBadge.trim()
                ? data.shareBadge
                : undefined,
            createdAtMs: Number(data.createdAtMs || 0),
          };
        });
        setPosts(nextPosts);
        setLoading(false);
        setErrorMsg('');
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'communityPosts');
      }
    );

    return unsub;
  }, [user]);

  // Live Replies Listener for currently expanded Thread
  useEffect(() => {
    if (!user || !expandedPostId) return;
    const repliesPath = `communityPosts/${expandedPostId}/replies`;
    const q = query(
      collection(db, 'communityPosts', expandedPostId, 'replies'),
      orderBy('createdAtMs', 'asc'),
      limit(40)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const nextReplies: CommunityReply[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            postId: String(data.postId || expandedPostId),
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || 'Member'),
            authorLevel: Math.max(1, Number(data.authorLevel) || 1),
            authorStreak: Math.max(0, Number(data.authorStreak) || 0),
            body: String(data.body || ''),
            createdAtMs: Number(data.createdAtMs || 0),
          };
        });
        setRepliesByPostId((prev) => ({
          ...prev,
          [expandedPostId]: nextReplies,
        }));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, repliesPath);
      }
    );

    return unsub;
  }, [user, expandedPostId]);

  // Live Co-Focus Rooms Listener
  useEffect(() => {
    if (!user) {
      setCoFocusRooms([]);
      return;
    }

    const q = query(
      collection(db, 'coFocusRooms'),
      orderBy('endsAtMs', 'desc'),
      limit(20)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const nextRooms: CoFocusRoom[] = snap.docs.map((d) => {
          const data = d.data();
          const topic =
            data.topic === 'study' ||
            data.topic === 'build' ||
            data.topic === 'reading'
              ? data.topic
              : 'deep-work';
          return {
            id: d.id,
            roomId: String(data.roomId || d.id),
            hostId: String(data.hostId || ''),
            hostName: String(data.hostName || 'Member'),
            title: String(data.title || 'Deep Work Sprint'),
            topic,
            durationMinutes: Math.max(5, Number(data.durationMinutes) || 25),
            endsAtMs: Number(data.endsAtMs || 0),
            participantCount: Math.max(0, Number(data.participantCount) || 0),
          };
        });
        setCoFocusRooms(nextRooms);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'coFocusRooms');
      }
    );

    return unsub;
  }, [user]);

  // Active Co-Focus Room Participants Listener
  useEffect(() => {
    if (!user || !activeRoomId) {
      setRoomParticipants([]);
      return;
    }

    const path = `coFocusRooms/${activeRoomId}/participants`;
    const q = query(
      collection(db, 'coFocusRooms', activeRoomId, 'participants'),
      orderBy('joinedAtMs', 'asc'),
      limit(30)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CoFocusParticipant[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid || d.id),
            displayName: String(data.displayName || 'Member'),
            goalLabel: String(data.goalLabel || ''),
            joinedAtMs: Number(data.joinedAtMs || 0),
          };
        });
        setRoomParticipants(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );

    return unsub;
  }, [user, activeRoomId]);

  const createPost = useCallback(
    async (
      topic: CommunityTopic,
      rawBody: string,
      options?: { pollOptions?: string[]; shareBadge?: string }
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!user) return { ok: false, error: 'Sign in with Google to post in Community.' };
      const body = rawBody.trim().slice(0, VALIDATION_LIMITS.MAX_COMMUNITY_POST_BODY);
      if (!body) return { ok: false, error: 'Write a tip, win, or question before posting.' };

      const cleanPoll = (options?.pollOptions || [])
        .map((o) => o.trim().slice(0, VALIDATION_LIMITS.MAX_POLL_OPTION_LENGTH))
        .filter(Boolean)
        .slice(0, VALIDATION_LIMITS.MAX_POLL_OPTIONS);

      const cleanBadge = (options?.shareBadge || '')
        .trim()
        .slice(0, VALIDATION_LIMITS.MAX_SHARE_BADGE_LENGTH);

      const postId = makeDocId('post');
      const levelInfo = computeLevelFromXp(profile.xp);
      const authorName =
        (profile.displayName || user.displayName || 'Explorer')
          .trim()
          .slice(0, VALIDATION_LIMITS.MAX_DISPLAY_NAME) || 'Explorer';

      const payload: Record<string, unknown> = {
        authorId: user.uid,
        authorName,
        authorLevel: Math.max(1, Math.min(999, levelInfo.level)),
        authorStreak: Math.max(0, Math.min(10000, profile.currentStreak || 0)),
        topic,
        body,
        likeCount: 0,
        replyCount: 0,
        createdAtMs: Date.now(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (cleanPoll.length >= 2) {
        payload.pollOptions = cleanPoll;
        payload.pollCounts = cleanPoll.map(() => 0);
      }
      if (cleanBadge) {
        payload.shareBadge = cleanBadge;
      }

      try {
        await setDoc(doc(db, 'communityPosts', postId), payload);
        setErrorMsg('');
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to publish thread.';
        setErrorMsg(msg);
        handleFirestoreError(err, OperationType.CREATE, `communityPosts/${postId}`);
      }
    },
    [user, profile.xp, profile.displayName, profile.currentStreak]
  );

  const toggleLike = useCallback(
    async (postId: string): Promise<void> => {
      if (!user) return;
      const likeRef = doc(db, 'communityPosts', postId, 'likes', user.uid);
      const postRef = doc(db, 'communityPosts', postId);

      try {
        const likeSnap = await getDoc(likeRef);
        const alreadyLiked = likeSnap.exists();
        const batch = writeBatch(db);

        if (alreadyLiked) {
          batch.delete(likeRef);
          batch.update(postRef, {
            likeCount: increment(-1),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(likeRef, {
            uid: user.uid,
            createdAt: serverTimestamp(),
          });
          batch.update(postRef, {
            likeCount: increment(1),
            updatedAt: serverTimestamp(),
          });
        }

        await batch.commit();

        const next = new Set(likedPostIds);
        if (alreadyLiked) {
          next.delete(postId);
        } else {
          next.add(postId);
        }
        persistLikes(next);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `communityPosts/${postId}/likes/${user.uid}`);
      }
    },
    [user, likedPostIds, persistLikes]
  );

  const votePoll = useCallback(
    async (postId: string, optionIndex: number): Promise<void> => {
      if (!user) return;
      if (optionIndex < 0 || optionIndex > 3) return;
      const voteRef = doc(db, 'communityPosts', postId, 'pollVotes', user.uid);
      const postRef = doc(db, 'communityPosts', postId);

      try {
        const existingVote = await getDoc(voteRef);
        if (existingVote.exists()) {
          const prevIdx = Number(existingVote.data().optionIndex);
          if (!Number.isNaN(prevIdx)) persistPollVote(postId, prevIdx);
          return;
        }
        const postSnap = await getDoc(postRef);
        if (!postSnap.exists()) return;
        const currentCounts = postSnap.data().pollCounts;
        if (!Array.isArray(currentCounts) || optionIndex >= currentCounts.length) return;

        const nextCounts = currentCounts.map((c, idx) =>
          idx === optionIndex ? (Math.max(0, Number(c) || 0) + 1) : Math.max(0, Number(c) || 0)
        );

        const batch = writeBatch(db);
        batch.set(voteRef, {
          uid: user.uid,
          optionIndex,
          createdAt: serverTimestamp(),
        });
        batch.update(postRef, {
          pollCounts: nextCounts,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        persistPollVote(postId, optionIndex);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `communityPosts/${postId}/pollVotes/${user.uid}`);
      }
    },
    [user, persistPollVote]
  );

  const addReply = useCallback(
    async (postId: string, rawBody: string): Promise<{ ok: boolean; error?: string }> => {
      if (!user) return { ok: false, error: 'Sign in with Google to reply.' };
      const body = rawBody.trim().slice(0, VALIDATION_LIMITS.MAX_COMMUNITY_REPLY_BODY);
      if (!body) return { ok: false, error: 'Write a reply before sending.' };

      const replyId = makeDocId('reply');
      const levelInfo = computeLevelFromXp(profile.xp);
      const authorName =
        (profile.displayName || user.displayName || 'Explorer')
          .trim()
          .slice(0, VALIDATION_LIMITS.MAX_DISPLAY_NAME) || 'Explorer';

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'communityPosts', postId, 'replies', replyId), {
          postId,
          authorId: user.uid,
          authorName,
          authorLevel: Math.max(1, Math.min(999, levelInfo.level)),
          authorStreak: Math.max(0, Math.min(10000, profile.currentStreak || 0)),
          body,
          createdAtMs: Date.now(),
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'communityPosts', postId), {
          replyCount: increment(1),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `communityPosts/${postId}/replies/${replyId}`);
      }
    },
    [user, profile.xp, profile.displayName, profile.currentStreak]
  );

  const deletePost = useCallback(
    async (postId: string): Promise<void> => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'communityPosts', postId));
        if (expandedPostId === postId) {
          setExpandedPostId(null);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `communityPosts/${postId}`);
      }
    },
    [user, expandedPostId]
  );

  const deleteReply = useCallback(
    async (postId: string, replyId: string): Promise<void> => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'communityPosts', postId, 'replies', replyId));
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.DELETE,
          `communityPosts/${postId}/replies/${replyId}`
        );
      }
    },
    [user]
  );

  const muteUser = useCallback(
    (authorId: string) => {
      if (!authorId) return;
      setMutedUserIds((prev) => {
        const next = new Set(prev);
        if (next.has(authorId)) next.delete(authorId);
        else next.add(authorId);
        if (uid) {
          try {
            localStorage.setItem(
              `podsync_muted_users_${uid}`,
              JSON.stringify(Array.from(next).slice(-100))
            );
          } catch {
            // ignore
          }
        }
        return next;
      });
    },
    [uid]
  );

  const reportContent = useCallback(
    async (
      targetType: 'post' | 'reply',
      targetId: string,
      postId: string,
      reason: CommunityReportReason
    ): Promise<{ ok: boolean }> => {
      if (!user) return { ok: false };
      const reportId = makeDocId('rep');
      try {
        await setDoc(doc(db, 'communityReports', reportId), {
          reporterId: user.uid,
          targetType,
          targetId,
          postId,
          reason,
          createdAt: serverTimestamp(),
        });
        if (targetType === 'post') {
          setHiddenPostIds((prev) => {
            const next = new Set(prev);
            next.add(targetId);
            if (uid) {
              try {
                localStorage.setItem(
                  `podsync_hidden_posts_${uid}`,
                  JSON.stringify(Array.from(next).slice(-200))
                );
              } catch {
                // ignore
              }
            }
            return next;
          });
        }
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `communityReports/${reportId}`);
      }
    },
    [user, uid]
  );

  const createCoFocusRoom = useCallback(
    async (
      rawTitle: string,
      topic: CoFocusTopic,
      durationMinutes: number,
      rawGoalLabel: string
    ): Promise<{ ok: boolean; roomId?: string; error?: string }> => {
      if (!user) return { ok: false, error: 'Sign in with Google to host a live co-focus room.' };
      const title =
        rawTitle.trim().slice(0, VALIDATION_LIMITS.MAX_COFOCUS_TITLE) || 'Deep Work Sprint';
      const mins = Math.max(5, Math.min(120, Math.round(durationMinutes || 25)));
      const goalLabel = rawGoalLabel.trim().slice(0, VALIDATION_LIMITS.MAX_COFOCUS_GOAL_LABEL);
      const roomId = makeDocId('room');
      const now = Date.now();
      const hostName =
        (profile.displayName || user.displayName || 'Explorer')
          .trim()
          .slice(0, VALIDATION_LIMITS.MAX_DISPLAY_NAME) || 'Explorer';

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'coFocusRooms', roomId), {
          roomId,
          hostId: user.uid,
          hostName,
          title,
          topic,
          durationMinutes: mins,
          endsAtMs: now + mins * 60 * 1000,
          participantCount: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'coFocusRooms', roomId, 'participants', user.uid), {
          uid: user.uid,
          displayName: hostName,
          goalLabel,
          joinedAtMs: now,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setActiveRoomId(roomId);
        return { ok: true, roomId };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `coFocusRooms/${roomId}`);
      }
    },
    [user, profile.displayName]
  );

  const joinCoFocusRoom = useCallback(
    async (roomId: string, rawGoalLabel: string): Promise<{ ok: boolean }> => {
      if (!user) return { ok: false };
      const goalLabel = rawGoalLabel.trim().slice(0, VALIDATION_LIMITS.MAX_COFOCUS_GOAL_LABEL);
      const displayName =
        (profile.displayName || user.displayName || 'Explorer')
          .trim()
          .slice(0, VALIDATION_LIMITS.MAX_DISPLAY_NAME) || 'Explorer';
      const participantRef = doc(db, 'coFocusRooms', roomId, 'participants', user.uid);
      const roomRef = doc(db, 'coFocusRooms', roomId);

      try {
        const snap = await getDoc(participantRef);
        const batch = writeBatch(db);
        if (snap.exists()) {
          batch.update(participantRef, {
            displayName,
            goalLabel,
            joinedAtMs: Date.now(),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(participantRef, {
            uid: user.uid,
            displayName,
            goalLabel,
            joinedAtMs: Date.now(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.update(roomRef, {
            participantCount: increment(1),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        setActiveRoomId(roomId);
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `coFocusRooms/${roomId}/participants/${user.uid}`);
      }
    },
    [user, profile.displayName]
  );

  const leaveCoFocusRoom = useCallback(
    async (roomId: string): Promise<void> => {
      if (!user) return;
      const participantRef = doc(db, 'coFocusRooms', roomId, 'participants', user.uid);
      const roomRef = doc(db, 'coFocusRooms', roomId);
      try {
        const snap = await getDoc(participantRef);
        if (snap.exists()) {
          const batch = writeBatch(db);
          batch.delete(participantRef);
          batch.update(roomRef, {
            participantCount: increment(-1),
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
        }
        if (activeRoomId === roomId) setActiveRoomId(null);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `coFocusRooms/${roomId}/participants/${user.uid}`);
      }
    },
    [user, activeRoomId]
  );

  return {
    posts,
    loading,
    errorMsg,
    expandedPostId,
    setExpandedPostId,
    repliesByPostId,
    likedPostIds,
    votedPolls,
    mutedUserIds,
    hiddenPostIds,
    coFocusRooms,
    activeRoomId,
    setActiveRoomId,
    roomParticipants,
    createPost,
    toggleLike,
    votePoll,
    addReply,
    deletePost,
    deleteReply,
    muteUser,
    reportContent,
    createCoFocusRoom,
    joinCoFocusRoom,
    leaveCoFocusRoom,
  };
}
