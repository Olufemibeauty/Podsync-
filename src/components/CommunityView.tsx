import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BarChart2,
  Check,
  Flag,
  Flame,
  Heart,
  LogIn,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Radio,
  Search,
  Send,
  Sparkles,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  VolumeX,
  X,
} from 'lucide-react';
import { useCommunityFeed } from '../hooks/useCommunityFeed';
import { computeLevelFromXp } from '../lib/gamification';
import {
  CoFocusTopic,
  CommunityReportReason,
  CommunityTopic,
  RingPalette,
  UserProfile,
  VALIDATION_LIMITS,
} from '../types/habit';
import { formatMmSs } from './FocusTimerModal';

interface CommunityViewProps {
  user: User | null;
  profile: UserProfile;
  palette: RingPalette;
  nowMs: number;
  todayPercent?: number;
  weeklyAvgPercent?: number;
  weeklyFocusMinutes?: number;
  pendingQuickWinDraft?: { body: string; badge?: string } | null;
  onConsumeWinDraft?: () => void;
  onSignIn: () => void;
  onJoinCoFocus: (label: string, minsLeft: number) => void;
  onOpenLeaderboard: () => void;
  onOpenPairing: () => void;
}

const TOPIC_OPTIONS: {
  id: CommunityTopic;
  label: string;
  placeholder: string;
}[] = [
  {
    id: 'tips',
    label: 'Tips',
    placeholder: 'Share a habit system, focus trick, or routine that works for you…',
  },
  {
    id: 'focus',
    label: 'Focus',
    placeholder: 'What are you locking in on today? Share a deep-work check-in…',
  },
  {
    id: 'wins',
    label: 'Wins',
    placeholder: 'Celebrate a streak milestone, finished sprint, or daily win…',
  },
  {
    id: 'chat',
    label: 'Chat',
    placeholder: 'Start a thread, ask a question, or tag @someone…',
  },
];

const COFOCUS_TOPICS: { id: CoFocusTopic; label: string }[] = [
  { id: 'deep-work', label: 'Deep Work' },
  { id: 'study', label: 'Study' },
  { id: 'build', label: 'Build' },
  { id: 'reading', label: 'Reading' },
];

function formatRelativeTime(createdAtMs: number, nowMs: number): string {
  if (!createdAtMs) return 'Just now';
  const diffSec = Math.max(0, Math.floor((nowMs - createdAtMs) / 1000));
  if (diffSec < 60) return 'now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d`;
}

function getTopicLabel(topic: CommunityTopic): string {
  switch (topic) {
    case 'tips':
      return 'Tips';
    case 'focus':
      return 'Focus';
    case 'wins':
      return 'Wins';
    case 'chat':
    default:
      return 'Chat';
  }
}

function getCoFocusTopicLabel(topic: CoFocusTopic): string {
  return COFOCUS_TOPICS.find((t) => t.id === topic)?.label || 'Deep Work';
}

function renderTextWithMentions(text: string, accentColor: string): React.ReactNode {
  const parts = text.split(/(@[A-Za-z0-9_.-]{2,32})/g);
  return parts.map((part, idx) => {
    if (part.startsWith('@') && part.length > 2) {
      return (
        <span key={idx} className="font-bold" style={{ color: accentColor }}>
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const CommunityView: React.FC<CommunityViewProps> = ({
  user,
  profile,
  palette,
  nowMs,
  todayPercent = 0,
  weeklyAvgPercent = 0,
  weeklyFocusMinutes = 0,
  pendingQuickWinDraft = null,
  onConsumeWinDraft,
  onSignIn,
  onJoinCoFocus,
  onOpenLeaderboard,
  onOpenPairing,
}) => {
  const {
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
  } = useCommunityFeed(user, profile);

  const [selectedFilter, setSelectedFilter] = useState<'all' | CommunityTopic | 'mentions'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [composerTopic, setComposerTopic] = useState<CommunityTopic>('tips');
  const [composerBody, setComposerBody] = useState('');
  const [composerBadge, setComposerBadge] = useState('');
  const [pollEnabled, setPollEnabled] = useState(false);
  const [pollDrafts, setPollDrafts] = useState<string[]>(['', '']);
  const [submittingPost, setSubmittingPost] = useState(false);
  const [postError, setPostError] = useState('');

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [submittingReplyFor, setSubmittingReplyFor] = useState<string | null>(null);
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    type: 'post' | 'reply';
    id: string;
    postId: string;
    authorName: string;
  } | null>(null);
  const [reportBanner, setReportBanner] = useState('');
  const [showMutedManager, setShowMutedManager] = useState(false);

  // Co-Focus Room creation state
  const [showHostRoom, setShowHostRoom] = useState(false);
  const [roomTitle, setRoomTitle] = useState('Morning Deep Work Sprint');
  const [roomTopic, setRoomTopic] = useState<CoFocusTopic>('deep-work');
  const [roomMins, setRoomMins] = useState(25);
  const [myRoomGoal, setMyRoomGoal] = useState('');
  const [roomBusy, setRoomBusy] = useState(false);

  // Consume external 1-tap share win draft (from Focus Studio or Share Card)
  useEffect(() => {
    if (!pendingQuickWinDraft) return;
    setComposerTopic('wins');
    setComposerBody(pendingQuickWinDraft.body);
    setComposerBadge(pendingQuickWinDraft.badge || '');
    onConsumeWinDraft?.();
  }, [pendingQuickWinDraft, onConsumeWinDraft]);

  const levelInfo = computeLevelFromXp(profile.xp);
  const myMentionToken = `@${(profile.displayName || '').trim().toLowerCase()}`;

  const activeRooms = useMemo(
    () => coFocusRooms.filter((r) => r.endsAtMs > nowMs),
    [coFocusRooms, nowMs]
  );
  const activeRoom = useMemo(
    () => activeRooms.find((r) => r.roomId === activeRoomId) || null,
    [activeRooms, activeRoomId]
  );

  // Clean out expired active room selection
  useEffect(() => {
    if (activeRoomId && !activeRooms.some((r) => r.roomId === activeRoomId)) {
      setActiveRoomId(null);
    }
  }, [activeRoomId, activeRooms, setActiveRoomId]);

  const sanitizedPosts = useMemo(
    () =>
      posts.filter(
        (p) => !mutedUserIds.has(p.authorId) && !hiddenPostIds.has(p.id)
      ),
    [posts, mutedUserIds, hiddenPostIds]
  );

  const isMentioningMe = (postId: string, body: string): boolean => {
    if (myMentionToken.length < 3) return false;
    if (body.toLowerCase().includes(myMentionToken)) return true;
    const reps = repliesByPostId[postId] || [];
    return reps.some((r) => r.body.toLowerCase().includes(myMentionToken));
  };

  const topicCounts = useMemo(() => {
    const counts: Record<'all' | CommunityTopic | 'mentions', number> = {
      all: sanitizedPosts.length,
      tips: 0,
      focus: 0,
      wins: 0,
      chat: 0,
      mentions: 0,
    };
    for (const p of sanitizedPosts) {
      counts[p.topic] += 1;
      if (isMentioningMe(p.id, p.body)) {
        counts.mentions += 1;
      }
    }
    return counts;
  }, [sanitizedPosts, repliesByPostId, myMentionToken]);

  const visiblePosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sanitizedPosts.filter((p) => {
      if (selectedFilter === 'mentions') {
        if (!isMentioningMe(p.id, p.body)) return false;
      } else if (selectedFilter !== 'all' && p.topic !== selectedFilter) {
        return false;
      }
      if (!q) return true;
      const inBody = p.body.toLowerCase().includes(q);
      const inAuthor = p.authorName.toLowerCase().includes(q);
      const inPoll = (p.pollOptions || []).some((opt) => opt.toLowerCase().includes(q));
      const inBadge = (p.shareBadge || '').toLowerCase().includes(q);
      return inBody || inAuthor || inPoll || inBadge;
    });
  }, [sanitizedPosts, selectedFilter, searchQuery, repliesByPostId, myMentionToken]);

  const activeTopicMeta =
    TOPIC_OPTIONS.find((t) => t.id === composerTopic) || TOPIC_OPTIONS[0];

  const handlePrefillStreakWin = () => {
    const focusHrs =
      weeklyFocusMinutes >= 60
        ? `${Math.floor(weeklyFocusMinutes / 60)}h ${weeklyFocusMinutes % 60}m`
        : `${weeklyFocusMinutes}m`;
    setComposerTopic('wins');
    setComposerBody(
      `Locked in today (${todayPercent}% synced) — ${profile.currentStreak}-day streak active with ${weeklyAvgPercent}% 7-day consistency and ${focusHrs} of deep focus this week.`
    );
    setComposerBadge(`${profile.currentStreak}d Streak · ${weeklyAvgPercent}% Avg`);
    setPostError('');
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composerBody.trim() || submittingPost) return;
    const validPoll = pollEnabled
      ? pollDrafts.map((o) => o.trim()).filter(Boolean)
      : undefined;
    if (pollEnabled && (!validPoll || validPoll.length < 2)) {
      setPostError('Add at least 2 poll options or turn off the poll toggle.');
      return;
    }

    setSubmittingPost(true);
    setPostError('');
    try {
      const res = await createPost(composerTopic, composerBody, {
        pollOptions: validPoll,
        shareBadge: composerBadge || undefined,
      });
      if (res.ok) {
        setComposerBody('');
        setComposerBadge('');
        setPollEnabled(false);
        setPollDrafts(['', '']);
      } else if (res.error) {
        setPostError(res.error);
      }
    } finally {
      setSubmittingPost(false);
    }
  };

  const handleSendReply = async (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    const text = (replyDrafts[postId] || '').trim();
    if (!text || submittingReplyFor === postId) return;
    setSubmittingReplyFor(postId);
    try {
      const res = await addReply(postId, text);
      if (res.ok) {
        setReplyDrafts((prev) => ({ ...prev, [postId]: '' }));
      }
    } finally {
      setSubmittingReplyFor(null);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (roomBusy) return;
    setRoomBusy(true);
    try {
      const res = await createCoFocusRoom(
        roomTitle,
        roomTopic,
        roomMins,
        myRoomGoal || `${getCoFocusTopicLabel(roomTopic)} Sprint`
      );
      if (res.ok) {
        setShowHostRoom(false);
        onJoinCoFocus(roomTitle.trim() || 'Co-Focus Sprint', roomMins);
      }
    } finally {
      setRoomBusy(false);
    }
  };

  const handleJoinRoom = async (roomId: string, title: string, endsAtMs: number) => {
    const minsLeft = Math.max(1, Math.ceil((endsAtMs - nowMs) / 60000));
    setRoomBusy(true);
    try {
      const res = await joinCoFocusRoom(roomId, myRoomGoal || title);
      if (res.ok) {
        onJoinCoFocus(title, minsLeft);
      }
    } finally {
      setRoomBusy(false);
    }
  };

  const handleSubmitReport = async (reason: CommunityReportReason) => {
    if (!reportTarget) return;
    await reportContent(reportTarget.type, reportTarget.id, reportTarget.postId, reason);
    setReportTarget(null);
    setReportBanner('Thanks — report submitted and content hidden from your feed.');
    window.setTimeout(() => setReportBanner(''), 3500);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4 sm:space-y-5 min-w-0">
      {/* Header Card */}
      <section className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 sm:p-5 shadow-[0_2px_14px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Online Social Threads · Live Co-Focus
            </div>
            <h2 className="mt-0.5 text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white font-display">
              Community Threads
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Focus live with others, vote on community polls, celebrate streak wins, and exchange routines.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="h-10 px-3 rounded-xl bg-[#EEF2EF] dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:bg-slate-200/80 dark:hover:bg-slate-700 transition-colors"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <span>Leagues</span>
            </button>
            <button
              type="button"
              onClick={onOpenPairing}
              className="h-10 px-3 rounded-xl bg-[#EEF2EF] dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:bg-slate-200/80 dark:hover:bg-slate-700 transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" style={{ color: palette.primary }} />
              <span>1-on-1 Pod</span>
            </button>
          </div>
        </div>
      </section>

      {/* Sign-In Gate when not authenticated */}
      {!user ? (
        <section className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-6 sm:p-8 text-center space-y-4 shadow-[0_2px_14px_rgba(15,23,42,0.03)]">
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl"
            style={{ backgroundColor: palette.softPrimary, color: palette.primary }}
          >
            <Users className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white font-display">
              Join the Global PodSync Threads
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Sign in with Google to join live Co-Focus rooms, vote on polls, share streak wins, and chat across topics.
            </p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={onSignIn}
              className="h-11 px-5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-2 whitespace-nowrap shadow-xs hover:opacity-95 transition-opacity"
              style={{ backgroundColor: palette.primary }}
            >
              <LogIn className="w-4 h-4" />
              <span>Sign in with Google</span>
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Live Co-Focus Rooms Strip */}
          <section className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 sm:p-5 shadow-[0_2px_14px_rgba(15,23,42,0.03)] space-y-3 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: palette.softSecondary, color: palette.secondary }}
                >
                  <Radio className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white font-display">
                    Live Co-Focus Rooms
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-num">
                    {activeRooms.length === 0
                      ? 'Start a shared silent sprint so others can lock in with you'
                      : `${activeRooms.length} live ${activeRooms.length === 1 ? 'room' : 'rooms'} running now`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowHostRoom((v) => !v)}
                className="h-9 px-3 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                style={{ backgroundColor: palette.secondary }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showHostRoom ? 'Close' : 'Host Sprint'}</span>
              </button>
            </div>

            {/* Host Co-Focus Room Form */}
            {showHostRoom && (
              <form
                onSubmit={(e) => void handleCreateRoom(e)}
                className="rounded-2xl bg-[#EEF2EF]/90 dark:bg-slate-900/80 p-3.5 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.MAX_COFOCUS_TITLE}
                    value={roomTitle}
                    onChange={(e) => setRoomTitle(e.target.value)}
                    placeholder="Room name (e.g. Late Night Build)"
                    className="h-10 rounded-xl bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none"
                  />
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.MAX_COFOCUS_GOAL_LABEL}
                    value={myRoomGoal}
                    onChange={(e) => setMyRoomGoal(e.target.value)}
                    placeholder="Your goal for this sprint (optional)"
                    className="h-10 rounded-xl bg-white dark:bg-slate-800 px-3 text-xs text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 flex-wrap">
                    {COFOCUS_TOPICS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setRoomTopic(t.id)}
                        className={`h-8 px-2.5 rounded-lg text-[11px] font-bold transition-colors ${
                          roomTopic === t.id
                            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {[15, 25, 50].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setRoomMins(m)}
                        className={`h-8 px-2.5 rounded-lg text-[11px] font-bold font-num ${
                          roomMins === m
                            ? 'text-white'
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                        style={roomMins === m ? { backgroundColor: palette.primary } : undefined}
                      >
                        {m}m
                      </button>
                    ))}
                    <button
                      type="submit"
                      disabled={roomBusy}
                      className="h-8 px-3.5 rounded-lg text-xs font-bold text-white whitespace-nowrap disabled:opacity-50"
                      style={{ backgroundColor: palette.primary }}
                    >
                      {roomBusy ? 'Starting…' : 'Go Live'}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Active Room List */}
            {activeRooms.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeRooms.slice(0, 6).map((room) => {
                  const remSecs = Math.max(0, Math.floor((room.endsAtMs - nowMs) / 1000));
                  const isJoined = activeRoomId === room.roomId;
                  return (
                    <div
                      key={room.roomId}
                      className={`rounded-2xl p-3.5 transition-colors space-y-2.5 ${
                        isJoined
                          ? 'bg-[#EEF2EF] dark:bg-slate-800/90 ring-1 ring-emerald-500/40'
                          : 'bg-[#EEF2EF]/70 dark:bg-slate-900/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {room.title}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-num truncate">
                            {getCoFocusTopicLabel(room.topic)} · Host {room.hostName} ·{' '}
                            {room.participantCount} in room
                          </div>
                        </div>
                        <span
                          className="text-xs font-extrabold font-mono-num shrink-0"
                          style={{ color: palette.primary }}
                        >
                          {formatMmSs(remSecs)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveRoomId(isJoined ? null : room.roomId)
                          }
                          className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                        >
                          {isJoined ? 'Hide crew' : 'View crew'}
                        </button>

                        {isJoined ? (
                          <button
                            type="button"
                            onClick={() => void leaveCoFocusRoom(room.roomId)}
                            className="h-8 px-3 rounded-xl bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-700 dark:text-slate-200"
                          >
                            Leave
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={roomBusy}
                            onClick={() =>
                              void handleJoinRoom(room.roomId, room.title, room.endsAtMs)
                            }
                            className="h-8 px-3 rounded-xl text-[11px] font-bold text-white whitespace-nowrap"
                            style={{ backgroundColor: palette.primary }}
                          >
                            Join Sprint
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Expanded Active Room Crew */}
            {activeRoom && (
              <div className="rounded-2xl bg-[#EEF2EF]/80 dark:bg-slate-900/75 p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  <span>Locked In · {activeRoom.title}</span>
                  <span className="font-num text-slate-400">
                    {roomParticipants.length} active
                  </span>
                </div>
                {roomParticipants.length === 0 ? (
                  <p className="text-[11px] text-slate-400">Syncing room participants…</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {roomParticipants.map((p) => (
                      <div
                        key={p.uid}
                        className="rounded-xl bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] flex items-center gap-1.5 max-w-full"
                      >
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: palette.primary }}
                        />
                        <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                          {p.displayName}
                        </span>
                        {p.goalLabel && (
                          <span className="text-slate-400 truncate max-w-[140px]">
                            · {p.goalLabel}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Inline Thread Composer */}
          <section className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 sm:p-5 shadow-[0_2px_14px_rgba(15,23,42,0.03)] overflow-hidden">
            <form onSubmit={handlePublishPost} className="flex gap-3 min-w-0">
              <div className="flex flex-col items-center shrink-0">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-extrabold text-white font-display"
                  style={{
                    background: `linear-gradient(135deg, ${palette.primary}, ${palette.secondary})`,
                  }}
                >
                  {(profile.displayName || user.displayName || 'E').charAt(0).toUpperCase()}
                </span>
                <div className="mt-2 w-[2px] flex-1 rounded-full bg-slate-200/80 dark:bg-slate-800" />
              </div>

              <div className="flex-1 min-w-0 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0 text-xs">
                    <span className="font-bold text-slate-900 dark:text-white truncate">
                      {profile.displayName || user.displayName || 'Explorer'}
                    </span>
                    <span className="text-slate-400 font-num whitespace-nowrap">
                      Lv.{levelInfo.level} · {profile.currentStreak}d
                    </span>
                  </div>

                  {/* Topic selector */}
                  <div className="flex items-center gap-1 flex-wrap">
                    {TOPIC_OPTIONS.map((t) => {
                      const active = composerTopic === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setComposerTopic(t.id)}
                          className={`h-8 px-2.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                            active
                              ? 'text-white'
                              : 'bg-[#EEF2EF] dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                          }`}
                          style={active ? { backgroundColor: palette.primary } : undefined}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {composerBadge && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[#EEF2EF] dark:bg-slate-900 px-3 py-1.5 text-[11px]">
                    <span className="font-bold font-num truncate" style={{ color: palette.primary }}>
                      Attached Card: {composerBadge}
                    </span>
                    <button
                      type="button"
                      onClick={() => setComposerBadge('')}
                      aria-label="Remove win badge"
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <textarea
                  rows={3}
                  maxLength={VALIDATION_LIMITS.MAX_COMMUNITY_POST_BODY}
                  value={composerBody}
                  onChange={(e) => {
                    setComposerBody(e.target.value);
                    if (postError) setPostError('');
                  }}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                      e.preventDefault();
                      void handlePublishPost(e);
                    }
                  }}
                  placeholder={activeTopicMeta.placeholder}
                  className="w-full resize-none rounded-2xl bg-[#EEF2EF]/90 dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300/60 dark:focus:ring-slate-700"
                />

                {/* Optional Poll Builder */}
                {pollEnabled && (
                  <div className="rounded-2xl bg-[#EEF2EF]/80 dark:bg-slate-900/75 p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      <span>Poll Options (2–4)</span>
                      <button
                        type="button"
                        onClick={() => {
                          setPollEnabled(false);
                          setPollDrafts(['', '']);
                        }}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        Remove poll
                      </button>
                    </div>
                    {pollDrafts.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          maxLength={VALIDATION_LIMITS.MAX_POLL_OPTION_LENGTH}
                          value={opt}
                          onChange={(e) =>
                            setPollDrafts((prev) =>
                              prev.map((v, i) => (i === idx ? e.target.value : v))
                            )
                          }
                          placeholder={`Option ${idx + 1}`}
                          className="flex-1 h-9 rounded-xl bg-white dark:bg-slate-800 px-3 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                        {pollDrafts.length > 2 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPollDrafts((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="Remove poll option"
                            className="h-9 w-9 rounded-xl bg-white dark:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-rose-500"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    {pollDrafts.length < VALIDATION_LIMITS.MAX_POLL_OPTIONS && (
                      <button
                        type="button"
                        onClick={() => setPollDrafts((prev) => [...prev, ''])}
                        className="text-[11px] font-bold inline-flex items-center gap-1"
                        style={{ color: palette.primary }}
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add option</span>
                      </button>
                    )}
                  </div>
                )}

                {(postError || errorMsg) && (
                  <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {postError || errorMsg}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setPollEnabled((v) => !v)}
                      className={`h-9 px-2.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                        pollEnabled
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                          : 'bg-[#EEF2EF] dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <BarChart2 className="w-3.5 h-3.5" />
                      <span>Poll</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePrefillStreakWin}
                      className="h-9 px-2.5 rounded-xl bg-[#EEF2EF] dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 hover:bg-slate-200/80 dark:hover:bg-slate-700 transition-colors"
                    >
                      <Flame className="w-3.5 h-3.5 text-orange-500" />
                      <span>Share Streak Win</span>
                    </button>
                    <span className="text-[11px] font-num text-slate-400 pl-1">
                      {composerBody.length}/{VALIDATION_LIMITS.MAX_COMMUNITY_POST_BODY}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={!composerBody.trim() || submittingPost}
                    className="h-10 px-4 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-45 transition-opacity shrink-0"
                    style={{ backgroundColor: palette.primary }}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{submittingPost ? 'Posting…' : 'Post Thread'}</span>
                  </button>
                </div>
              </div>
            </form>
          </section>

          {reportBanner && (
            <div className="rounded-2xl bg-emerald-500/12 border border-emerald-500/25 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
              <span>{reportBanner}</span>
              <button
                type="button"
                onClick={() => setReportBanner('')}
                className="text-emerald-600 dark:text-emerald-400"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Search + Topic / Mentions Filter */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 rounded-2xl bg-[#FAFBF9] dark:bg-[#171E1B] px-3.5 h-11 shadow-[0_2px_10px_rgba(15,23,42,0.02)]">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search threads, @people, or polls…"
                aria-label="Search community threads"
                className="min-w-0 flex-1 bg-transparent text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar min-w-0">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'tips', label: 'Tips' },
                    { id: 'focus', label: 'Focus' },
                    { id: 'wins', label: 'Wins' },
                    { id: 'chat', label: 'Chat' },
                    { id: 'mentions', label: 'Mentions' },
                  ] as const
                ).map((tab) => {
                  const active = selectedFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSelectedFilter(tab.id)}
                      className={`h-9 px-3.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                        active
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs'
                          : 'bg-[#FAFBF9] dark:bg-[#171E1B] text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`font-num text-[11px] ${
                          active ? 'opacity-80' : 'text-slate-400'
                        }`}
                      >
                        {topicCounts[tab.id]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {mutedUserIds.size > 0 && (
                <button
                  type="button"
                  onClick={() => setShowMutedManager((v) => !v)}
                  className="text-[11px] font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
                >
                  {mutedUserIds.size} muted · {showMutedManager ? 'Hide' : 'Manage'}
                </button>
              )}
            </div>

            {showMutedManager && mutedUserIds.size > 0 && (
              <div className="rounded-2xl bg-[#FAFBF9] dark:bg-[#171E1B] p-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-500 font-semibold">Muted accounts:</span>
                {Array.from(mutedUserIds).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => muteUser(id)}
                    className="h-7 px-2.5 rounded-lg bg-[#EEF2EF] dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
                  >
                    <VolumeX className="w-3 h-3" />
                    <span>Unmute ({id.slice(0, 6)}…)</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Live Threads Feed */}
          {loading && posts.length === 0 ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 sm:p-5 animate-pulse space-y-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-slate-200 dark:bg-slate-800" />
                    <div className="space-y-1.5 flex-1">
                      <div className="h-3 w-32 rounded bg-slate-200 dark:bg-slate-800" />
                      <div className="h-2.5 w-20 rounded bg-slate-200/70 dark:bg-slate-800/70" />
                    </div>
                  </div>
                  <div className="h-10 w-full rounded bg-slate-200/70 dark:bg-slate-800/70" />
                </div>
              ))}
            </div>
          ) : visiblePosts.length === 0 ? (
            <section className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-6 sm:p-8 text-center space-y-2 shadow-[0_2px_14px_rgba(15,23,42,0.03)]">
              <div
                className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl"
                style={{ backgroundColor: palette.softSecondary, color: palette.secondary }}
              >
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {searchQuery.trim()
                  ? 'No matching threads'
                  : selectedFilter === 'mentions'
                  ? 'No @mentions yet'
                  : selectedFilter === 'all'
                  ? 'No community threads yet'
                  : `No ${getTopicLabel(selectedFilter)} threads yet`}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {searchQuery.trim()
                  ? 'Try clearing your search or switching topics.'
                  : 'Be the first to share a tip, focus check-in, or poll above.'}
              </p>
            </section>
          ) : (
            <div className="space-y-3">
              {visiblePosts.map((post) => {
                const isExpanded = expandedPostId === post.id;
                const isLiked = likedPostIds.has(post.id);
                const isOwnPost = post.authorId === user.uid;
                const replies = (repliesByPostId[post.id] || []).filter(
                  (r) => !mutedUserIds.has(r.authorId)
                );
                const showThreadLine = isExpanded || post.replyCount > 0;
                const hasPoll =
                  Array.isArray(post.pollOptions) && post.pollOptions.length >= 2;
                const pollCounts = post.pollCounts || [];
                const totalPollVotes = pollCounts.reduce(
                  (sum, c) => sum + Math.max(0, Number(c) || 0),
                  0
                );
                const userVotedIdx = votedPolls[post.id];
                const hasVoted = typeof userVotedIdx === 'number';

                return (
                  <article
                    key={post.id}
                    className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] p-4 sm:p-5 shadow-[0_2px_14px_rgba(15,23,42,0.03)] overflow-hidden"
                  >
                    <div className="flex gap-3 min-w-0">
                      {/* Left Thread Avatar & Vertical Rail */}
                      <div className="flex flex-col items-center shrink-0">
                        <span
                          className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-extrabold text-white font-display"
                          style={{
                            backgroundColor: isOwnPost ? palette.primary : palette.secondary,
                          }}
                        >
                          {post.authorName.charAt(0).toUpperCase()}
                        </span>
                        {showThreadLine && (
                          <div className="mt-2 w-[2px] flex-1 min-h-[20px] rounded-full bg-slate-200 dark:bg-slate-800" />
                        )}
                      </div>

                      {/* Right Thread Content */}
                      <div className="flex-1 min-w-0">
                        {/* Author Meta Row */}
                        <div className="flex items-start justify-between gap-2 relative">
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0 text-xs">
                            <span className="font-bold text-slate-900 dark:text-white truncate max-w-[160px] sm:max-w-none">
                              {post.authorName}
                            </span>
                            <span className="text-slate-400 font-num">
                              Lv.{post.authorLevel}
                            </span>
                            {post.authorStreak > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-orange-500 font-num font-semibold">
                                <Flame className="w-3 h-3 fill-current" />
                                {post.authorStreak}d
                              </span>
                            )}
                            <span className="text-slate-400">·</span>
                            <span className="font-bold" style={{ color: palette.primary }}>
                              {getTopicLabel(post.topic)}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-400 font-num">
                              {formatRelativeTime(post.createdAtMs, nowMs)}
                            </span>
                          </div>

                          {isOwnPost ? (
                            <div className="flex items-center gap-1 shrink-0">
                              {confirmDeletePostId === post.id ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmDeletePostId(null);
                                      void deletePost(post.id);
                                    }}
                                    className="h-7 px-2 rounded-lg bg-rose-600 text-[11px] font-bold text-white"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeletePostId(null)}
                                    className="h-7 px-2 rounded-lg bg-[#EEF2EF] dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeletePostId(post.id)}
                                  aria-label="Delete thread"
                                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-rose-500 hover:bg-[#EEF2EF] dark:hover:bg-slate-800 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="relative shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenMenuId(openMenuId === post.id ? null : post.id)
                                }
                                aria-label="Thread moderation options"
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-[#EEF2EF] dark:hover:bg-slate-800 transition-colors"
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </button>
                              {openMenuId === post.id && (
                                <div className="absolute right-0 top-9 z-20 w-44 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xl p-1.5 space-y-0.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setExpandedPostId(post.id);
                                      setReplyDrafts((prev) => ({
                                        ...prev,
                                        [post.id]: `@${post.authorName.replace(/\s+/g, '')} `,
                                      }));
                                    }}
                                    className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#EEF2EF] dark:hover:bg-slate-800"
                                  >
                                    Mention @{post.authorName}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      muteUser(post.authorId);
                                    }}
                                    className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#EEF2EF] dark:hover:bg-slate-800 flex items-center gap-2"
                                  >
                                    <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                                    <span className="truncate">Mute {post.authorName}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setReportTarget({
                                        type: 'post',
                                        id: post.id,
                                        postId: post.id,
                                        authorName: post.authorName,
                                      });
                                    }}
                                    className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-2"
                                  >
                                    <Flag className="w-3.5 h-3.5" />
                                    <span>Report thread</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Optional Shared Win Snapshot Bar */}
                        {post.shareBadge && (
                          <div className="mt-2 rounded-xl bg-[#EEF2EF]/90 dark:bg-slate-900/80 px-3 py-2 flex items-center gap-2 text-xs font-bold font-num">
                            <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span className="text-slate-800 dark:text-slate-100 truncate">
                              {post.shareBadge}
                            </span>
                          </div>
                        )}

                        {/* Thread Body */}
                        <p className="mt-1.5 text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap break-words leading-relaxed">
                          {renderTextWithMentions(post.body, palette.primary)}
                        </p>

                        {/* Interactive Poll */}
                        {hasPoll && (
                          <div className="mt-3 space-y-1.5">
                            {(post.pollOptions || []).map((opt, idx) => {
                              const count = Math.max(0, Number(pollCounts[idx] || 0));
                              const pct =
                                totalPollVotes > 0
                                  ? Math.round((count / totalPollVotes) * 100)
                                  : 0;
                              const isChoice = userVotedIdx === idx;
                              return (
                                <button
                                  key={`${post.id}-poll-${idx}`}
                                  type="button"
                                  disabled={hasVoted}
                                  onClick={() => void votePoll(post.id, idx)}
                                  className={`relative w-full overflow-hidden rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                                    hasVoted
                                      ? 'cursor-default bg-[#EEF2EF]/80 dark:bg-slate-900/80'
                                      : 'bg-[#EEF2EF] dark:bg-slate-900 hover:bg-slate-200/80 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  {hasVoted && (
                                    <div
                                      className="absolute inset-y-0 left-0 transition-all duration-300"
                                      style={{
                                        width: `${pct}%`,
                                        backgroundColor: isChoice
                                          ? `${palette.primary}30`
                                          : 'rgba(148, 163, 184, 0.16)',
                                      }}
                                    />
                                  )}
                                  <div className="relative flex items-center justify-between gap-2">
                                    <span className="font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 min-w-0 truncate">
                                      {isChoice && (
                                        <Check
                                          className="w-3.5 h-3.5 shrink-0"
                                          style={{ color: palette.primary }}
                                        />
                                      )}
                                      <span className="truncate">{opt}</span>
                                    </span>
                                    {hasVoted && (
                                      <span className="font-num font-bold text-slate-600 dark:text-slate-300 shrink-0">
                                        {pct}%
                                      </span>
                                    )}
                                  </div>
                                </button>
                              );
                            })}
                            <div className="text-[11px] text-slate-400 font-num pl-0.5">
                              {totalPollVotes} {totalPollVotes === 1 ? 'vote' : 'votes'}
                              {!hasVoted ? ' · Tap an option to vote' : ''}
                            </div>
                          </div>
                        )}

                        {/* Like & Reply Actions */}
                        <div className="mt-2.5 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void toggleLike(post.id)}
                            className={`h-9 px-2.5 -ml-2 rounded-xl inline-flex items-center gap-1.5 text-xs font-bold font-num transition-colors ${
                              isLiked
                                ? 'text-rose-500 bg-rose-500/10'
                                : 'text-slate-500 dark:text-slate-400 hover:bg-[#EEF2EF] dark:hover:bg-slate-800'
                            }`}
                          >
                            <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                            <span>{post.likeCount}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setExpandedPostId(isExpanded ? null : post.id)}
                            className={`h-9 px-2.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-bold font-num transition-colors ${
                              isExpanded
                                ? 'text-slate-900 dark:text-white bg-[#EEF2EF] dark:bg-slate-800'
                                : 'text-slate-500 dark:text-slate-400 hover:bg-[#EEF2EF] dark:hover:bg-slate-800'
                            }`}
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span>{post.replyCount}</span>
                            <span className="font-sans font-semibold">
                              {isExpanded
                                ? 'Hide replies'
                                : post.replyCount > 0
                                ? 'View thread'
                                : 'Reply'}
                            </span>
                          </button>
                        </div>

                        {/* Expanded Thread Replies */}
                        {isExpanded && (
                          <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-800/80 space-y-3">
                            {replies.length === 0 ? (
                              <p className="text-xs text-slate-400">
                                No replies yet. Start the conversation below.
                              </p>
                            ) : (
                              <div className="space-y-2.5">
                                {replies.map((reply) => {
                                  const isOwnReply = reply.authorId === user.uid;
                                  return (
                                    <div
                                      key={reply.id}
                                      className="flex items-start gap-2.5 rounded-2xl bg-[#EEF2EF]/70 dark:bg-slate-900/70 px-3 py-2.5"
                                    >
                                      <span
                                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                                        style={{
                                          backgroundColor: isOwnReply
                                            ? palette.primary
                                            : palette.secondary,
                                        }}
                                      >
                                        {reply.authorName.charAt(0).toUpperCase()}
                                      </span>
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2">
                                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                            <span className="font-bold text-slate-900 dark:text-white truncate">
                                              {reply.authorName}
                                            </span>
                                            <span className="text-slate-400 font-num">
                                              Lv.{reply.authorLevel} ·{' '}
                                              {formatRelativeTime(reply.createdAtMs, nowMs)}
                                            </span>
                                          </div>
                                          {isOwnReply ? (
                                            <button
                                              type="button"
                                              onClick={() => void deleteReply(post.id, reply.id)}
                                              aria-label="Delete reply"
                                              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:text-rose-500"
                                            >
                                              <Trash2 className="w-3 h-3" />
                                            </button>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setReportTarget({
                                                  type: 'reply',
                                                  id: reply.id,
                                                  postId: post.id,
                                                  authorName: reply.authorName,
                                                })
                                              }
                                              aria-label="Report reply"
                                              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:text-rose-500"
                                            >
                                              <Flag className="w-3 h-3" />
                                            </button>
                                          )}
                                        </div>
                                        <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed">
                                          {renderTextWithMentions(reply.body, palette.primary)}
                                        </p>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* Reply Input */}
                            <form
                              onSubmit={(e) => void handleSendReply(post.id, e)}
                              className="flex items-center gap-2 min-w-0"
                            >
                              <input
                                type="text"
                                maxLength={VALIDATION_LIMITS.MAX_COMMUNITY_REPLY_BODY}
                                value={replyDrafts[post.id] || ''}
                                onChange={(e) =>
                                  setReplyDrafts((prev) => ({
                                    ...prev,
                                    [post.id]: e.target.value,
                                  }))
                                }
                                placeholder={`Reply to ${post.authorName}…`}
                                className="min-w-0 flex-1 h-10 rounded-xl bg-[#EEF2EF] dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                              />
                              <button
                                type="submit"
                                disabled={
                                  !(replyDrafts[post.id] || '').trim() ||
                                  submittingReplyFor === post.id
                                }
                                className="h-10 px-3.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap disabled:opacity-45"
                                style={{ backgroundColor: palette.primary }}
                              >
                                <Send className="w-3.5 h-3.5" />
                                <span>
                                  {submittingReplyFor === post.id ? 'Sending…' : 'Reply'}
                                </span>
                              </button>
                            </form>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Report Modal */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs p-4"
          onClick={() => setReportTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-[28px] bg-[#FAFBF9] dark:bg-[#171E1B] p-5 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Report {reportTarget.authorName}&apos;s {reportTarget.type}
              </h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="h-8 w-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select a reason. Reported threads are hidden from your feed immediately.
            </p>
            <div className="space-y-2">
              {(
                [
                  { id: 'spam', label: 'Spam or self-promotion' },
                  { id: 'harassment', label: 'Harassment or disrespectful' },
                  { id: 'off-topic', label: 'Off-topic or inappropriate' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => void handleSubmitReport(r.id)}
                  className="w-full h-10 rounded-xl bg-[#EEF2EF] dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 px-3.5 text-left text-xs font-bold text-slate-800 dark:text-slate-100"
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
