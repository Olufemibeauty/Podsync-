import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  CheckCircle2,
  Flame,
  Lightbulb,
  ListChecks,
  Loader2,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  Trash2,
} from 'lucide-react';
import { FocusAgentPlan, runFocusStudioAgent } from '../lib/aiCoach';
import {
  BrainDumpItem,
  DailyLog,
  FocusTimerSession,
  HabitGoal,
  PodMemberSummary,
  RingPalette,
} from '../types/habit';
import { formatMmSs } from './FocusTimerModal';

type WorkflowPreset = 'morning' | 'deep-build' | 'backlog-clear';
type StudioStage = 1 | 2 | 3;
type SelectedNodeId =
  | 'goals-notes'
  | 'shield-energy'
  | 'agent'
  | 'tasks'
  | 'timer'
  | 'shield'
  | 'share';

interface DeliverableTask {
  id: string;
  text: string;
  done: boolean;
  source: 'agent' | 'user' | 'brain-dump';
}

interface StoredStudioState {
  preset: WorkflowPreset;
  directive: string;
  plan: FocusAgentPlan | null;
  deliverables: DeliverableTask[];
}

interface FocusStudioViewProps {
  habits: HabitGoal[];
  brainDumpItems: BrainDumpItem[];
  todayFullLog: DailyLog;
  streak: number;
  partner: PodMemberSummary | null;
  focusSession: FocusTimerSession | null;
  isDistractionsUnlocked: boolean;
  pendingImportantCount: number;
  todayKey: string;
  palette: RingPalette;
  onStartFocusTimer: (
    habit: HabitGoal | null,
    durationMinutes: number,
    mode: 'focus' | 'break'
  ) => void;
  onOpenFocusTimerModal: (habit: HabitGoal | null) => void;
  onOpenTimerView: () => void;
  onNudgeHabit: (habit: HabitGoal, direction: 1 | -1) => void;
  onOpenShield: () => void;
  onOpenBrainDump: () => void;
  onToggleBrainDump: (id: string) => void;
  onShareWinToCommunity: (summaryText: string, badge: string) => void;
  onOpenCreateGoal: () => void;
}

const STUDIO_STORAGE_PREFIX = 'podsync_focus_studio_v1_';

const PRESET_CONFIG: Record<
  WorkflowPreset,
  { label: string; defaultDirective: string; defaultMinutes: number }
> = {
  morning: {
    label: 'Morning Plan',
    defaultDirective: 'Sequence my highest-priority habit and clear key blockers first.',
    defaultMinutes: 25,
  },
  'deep-build': {
    label: 'Deep Build',
    defaultDirective: 'Lock in a distraction-free 50m deep work block on my flagship goal.',
    defaultMinutes: 50,
  },
  'backlog-clear': {
    label: 'Backlog Clear',
    defaultDirective: 'Turn open brain dump captures into concrete, shippable checklist steps.',
    defaultMinutes: 15,
  },
};

function loadStudioState(todayKey: string): StoredStudioState {
  try {
    const raw = localStorage.getItem(`${STUDIO_STORAGE_PREFIX}${todayKey}`);
    if (!raw) {
      return {
        preset: 'morning',
        directive: '',
        plan: null,
        deliverables: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<StoredStudioState>;
    const preset: WorkflowPreset =
      parsed.preset === 'deep-build' || parsed.preset === 'backlog-clear'
        ? parsed.preset
        : 'morning';
    return {
      preset,
      directive: typeof parsed.directive === 'string' ? parsed.directive : '',
      plan: parsed.plan && typeof parsed.plan === 'object' ? parsed.plan : null,
      deliverables: Array.isArray(parsed.deliverables) ? parsed.deliverables : [],
    };
  } catch {
    return {
      preset: 'morning',
      directive: '',
      plan: null,
      deliverables: [],
    };
  }
}

export const FocusStudioView: React.FC<FocusStudioViewProps> = ({
  habits,
  brainDumpItems,
  todayFullLog,
  streak,
  partner,
  focusSession,
  isDistractionsUnlocked,
  pendingImportantCount,
  todayKey,
  palette,
  onStartFocusTimer,
  onOpenFocusTimerModal,
  onOpenTimerView,
  onNudgeHabit,
  onOpenShield,
  onOpenBrainDump,
  onToggleBrainDump,
  onShareWinToCommunity,
  onOpenCreateGoal,
}) => {
  const initialState = useMemo(() => loadStudioState(todayKey), [todayKey]);

  const [preset, setPreset] = useState<WorkflowPreset>(initialState.preset);
  const [directive, setDirective] = useState<string>(initialState.directive);
  const [plan, setPlan] = useState<FocusAgentPlan | null>(initialState.plan);
  const [deliverables, setDeliverables] = useState<DeliverableTask[]>(
    initialState.deliverables
  );
  const [activeStage, setActiveStage] = useState<StudioStage>(
    initialState.plan ? 3 : 2
  );
  const [selectedNode, setSelectedNode] = useState<SelectedNodeId>('agent');
  const [runningAgent, setRunningAgent] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [newTaskInput, setNewTaskInput] = useState('');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const taskInputRef = useRef<HTMLInputElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loaded = loadStudioState(todayKey);
    setPreset(loaded.preset);
    setDirective(loaded.directive);
    setPlan(loaded.plan);
    setDeliverables(loaded.deliverables);
  }, [todayKey]);

  useEffect(() => {
    try {
      const state: StoredStudioState = {
        preset,
        directive,
        plan,
        deliverables,
      };
      localStorage.setItem(`${STUDIO_STORAGE_PREFIX}${todayKey}`, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [preset, directive, plan, deliverables, todayKey]);

  const openBrainDump = useMemo(
    () => brainDumpItems.filter((item) => !item.done),
    [brainDumpItems]
  );

  const pendingGoals = useMemo(
    () =>
      habits.filter(
        (h) => Number(todayFullLog.entries[h.id] || 0) < Math.max(1, h.target)
      ),
    [habits, todayFullLog.entries]
  );

  const recommendedGoal = useMemo(() => {
    if (habits.length === 0) return null;
    if (plan?.recommendedGoalTitle) {
      const targetLower = plan.recommendedGoalTitle.toLowerCase();
      const exact = habits.find((h) => h.title.toLowerCase() === targetLower);
      if (exact) return exact;
      const partial = habits.find(
        (h) =>
          h.title.toLowerCase().includes(targetLower) ||
          targetLower.includes(h.title.toLowerCase())
      );
      if (partial) return partial;
    }
    const importantPending = pendingGoals.find((h) => h.isImportant);
    return importantPending || pendingGoals[0] || habits[0];
  }, [habits, pendingGoals, plan?.recommendedGoalTitle]);

  const recommendedMinutes = plan?.recommendedMinutes || PRESET_CONFIG[preset].defaultMinutes;
  const focusMinutesToday = Number(todayFullLog.focusMinutes || 0);
  const completedDeliverablesCount = deliverables.filter((d) => d.done).length;

  const notifyFeedback = (msg: string) => {
    setActionFeedback(msg);
    window.setTimeout(() => {
      setActionFeedback((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  const handleRunAgent = async (overridePreset?: WorkflowPreset) => {
    const activePreset = overridePreset || preset;
    if (overridePreset) setPreset(overridePreset);

    setSelectedNode('agent');
    setRunningAgent(true);
    setAgentError(null);
    setActiveStage(2);

    try {
      const nextPlan = await runFocusStudioAgent({
        directive: directive.trim() || PRESET_CONFIG[activePreset].defaultDirective,
        preset: activePreset,
        habits,
        todayEntries: todayFullLog.entries,
        brainDumpItems,
        streak,
        focusMinutes: focusMinutesToday,
        isShieldUnlocked: isDistractionsUnlocked,
        partner,
      });

      setPlan(nextPlan);
      setDeliverables((prev) => {
        const keptUserTasks = prev.filter((t) => t.source !== 'agent' || t.done);
        const agentTasks: DeliverableTask[] = nextPlan.deliverables.map((text, idx) => ({
          id: `agent-${Date.now()}-${idx}`,
          text,
          done: false,
          source: 'agent',
        }));
        return [...agentTasks, ...keptUserTasks].slice(0, 10);
      });
      setActiveStage(3);
      notifyFeedback('Agent sprint plan ready');
    } catch (err) {
      setAgentError(
        err instanceof Error ? err.message : 'Unable to run Focus Studio Agent right now.'
      );
    } finally {
      setRunningAgent(false);
    }
  };

  const handleAddDeliverable = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = newTaskInput.trim();
    if (!trimmed) return;
    setDeliverables((prev) => [
      {
        id: `task-${Date.now()}`,
        text: trimmed.slice(0, 120),
        done: false,
        source: 'user',
      },
      ...prev,
    ]);
    setNewTaskInput('');
  };

  const handleImportBrainDump = () => {
    setSelectedNode('tasks');
    setActiveStage(3);
    if (openBrainDump.length === 0) {
      onOpenBrainDump();
      return;
    }
    const existingTexts = new Set(deliverables.map((d) => d.text.toLowerCase()));
    const fresh = openBrainDump
      .filter((item) => !existingTexts.has(item.text.toLowerCase()))
      .slice(0, 3);

    if (fresh.length === 0) {
      notifyFeedback('All open captures are already queued');
      return;
    }

    setDeliverables((prev) => [
      ...fresh.map((item) => ({
        id: `bd-${item.id}-${Date.now()}`,
        text: item.text,
        done: false,
        source: 'brain-dump' as const,
      })),
      ...prev,
    ]);
    fresh.forEach((item) => onToggleBrainDump(item.id));
    notifyFeedback(`Pulled ${fresh.length} capture${fresh.length === 1 ? '' : 's'} into sprint`);
  };

  const handleLaunchSprint = () => {
    setSelectedNode('timer');
    setActiveStage(3);
    onStartFocusTimer(recommendedGoal, recommendedMinutes, 'focus');
    onOpenFocusTimerModal(recommendedGoal);
    notifyFeedback(
      `Started ${recommendedMinutes}m sprint${recommendedGoal ? ` · ${recommendedGoal.title}` : ''}`
    );
  };

  const handleShieldOrLogAction = () => {
    setSelectedNode('shield');
    setActiveStage(3);
    if (recommendedGoal) {
      onNudgeHabit(recommendedGoal, 1);
      notifyFeedback(`Logged +1 on ${recommendedGoal.title}`);
    } else {
      onOpenShield();
    }
  };

  const handleShareWin = () => {
    setSelectedNode('share');
    setActiveStage(3);
    const completedList = deliverables.filter((d) => d.done);
    const defaultDraft =
      plan?.communityShareDraft ||
      (completedList.length > 0
        ? `Shipped ${completedList.length} sprint deliverable${completedList.length === 1 ? '' : 's'}${recommendedGoal ? ` on ${recommendedGoal.title}` : ''} (${focusMinutesToday}m deep focus today).`
        : `Locked in ${focusMinutesToday}m deep focus today on ${recommendedGoal?.title || 'my daily priorities'} (${streak}d streak).`);
    onShareWinToCommunity(defaultDraft, 'Focus Studio');
  };

  const handleStageSelect = (stage: StudioStage) => {
    setActiveStage(stage);
    if (stage === 1) setSelectedNode('goals-notes');
    if (stage === 2) setSelectedNode('agent');
    if (stage === 3) setSelectedNode('timer');
  };

  const toggleDeliverable = (id: string) => {
    setDeliverables((prev) =>
      prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );
  };

  const removeDeliverable = (id: string) => {
    setDeliverables((prev) => prev.filter((item) => item.id !== id));
  };

  const outputNodes: {
    id: 'tasks' | 'timer' | 'shield' | 'share';
    label: string;
    icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
    accent: string;
    onClick: () => void;
  }[] = [
    {
      id: 'tasks',
      label: 'Triage Notes',
      icon: ListChecks,
      accent: '#10B981',
      onClick: handleImportBrainDump,
    },
    {
      id: 'timer',
      label: 'Launch Timer',
      icon: Timer,
      accent: palette.primary,
      onClick: handleLaunchSprint,
    },
    {
      id: 'shield',
      label: recommendedGoal ? 'Log Goal +1' : 'Focus Shield',
      icon: ShieldCheck,
      accent: '#F59E0B',
      onClick: handleShieldOrLogAction,
    },
    {
      id: 'share',
      label: 'Share Win',
      icon: Send,
      accent: '#6366F1',
      onClick: handleShareWin,
    },
  ];

  const activeNodeDescription = useMemo(() => {
    switch (selectedNode) {
      case 'goals-notes':
        return `${pendingGoals.length} pending goal${pendingGoals.length === 1 ? '' : 's'} & ${openBrainDump.length} open Brain Dump capture${openBrainDump.length === 1 ? '' : 's'} feeding the agent`;
      case 'shield-energy':
        return `${streak}-day streak · ${focusMinutesToday}m deep focus · Shield ${isDistractionsUnlocked ? 'unlocked' : 'active'}`;
      case 'tasks':
        return `Triage open Brain Dump notes directly into your sprint checklist`;
      case 'timer':
        return `Launch a ${recommendedMinutes}m sprint${recommendedGoal ? ` for ${recommendedGoal.title}` : ''}`;
      case 'shield':
        return recommendedGoal
          ? `Log +1 progress toward ${recommendedGoal.title} or manage Focus Shield`
          : `Manage Focus Shield and priority habit gating`;
      case 'share':
        return `Post your finished sprint win directly to Community Threads`;
      default:
        return plan
          ? `Agent plan ready · ${deliverables.length} deliverables queued`
          : `Click Focus Agent or Start Building to orchestrate your sprint`;
    }
  }, [
    selectedNode,
    pendingGoals.length,
    openBrainDump.length,
    streak,
    focusMinutesToday,
    isDistractionsUnlocked,
    recommendedMinutes,
    recommendedGoal,
    plan,
    deliverables.length,
  ]);

  return (
    <div className="space-y-4 sm:space-y-5 min-w-0">
      {/* Dot-Matrix Agentic Canvas faithfully modeled after n8n AI Agent workflow */}
      <section className="relative rounded-[28px] border border-slate-200/80 dark:border-slate-800/90 bg-[#FAFAFC] dark:bg-[#111614] shadow-[0_8px_32px_rgba(15,23,42,0.045)] overflow-hidden bg-[radial-gradient(#D1D5DB_1.2px,transparent_1.2px)] dark:bg-[radial-gradient(#26332E_1.2px,transparent_1.2px)] [background-size:22px_22px]">
        <div className="relative px-3 sm:px-6 pt-4 pb-5">
          {/* Floating Pill Top Workspace Bar matching n8n header pill */}
          <div className="mx-auto max-w-4xl rounded-full bg-white/95 dark:bg-[#18201D]/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-[0_4px_22px_rgba(15,23,42,0.06)] px-3.5 sm:px-5 py-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 shrink-0">
              {/* Crisp 3-node workflow emblem */}
              <svg
                width="20"
                height="16"
                viewBox="0 0 24 18"
                fill="none"
                aria-hidden="true"
                className="text-slate-900 dark:text-white shrink-0"
              >
                <circle cx="4" cy="9" r="2.2" fill="currentColor" />
                <circle cx="12" cy="4" r="2.2" fill="currentColor" />
                <circle cx="12" cy="14" r="2.2" fill="currentColor" />
                <circle cx="20" cy="9" r="2.2" fill="currentColor" />
                <path
                  d="M6.2 9H9.2C10.2 9 10.5 4 11.8 4M6.2 9H9.2C10.2 9 10.5 14 11.8 14M14.2 4C16.2 4 16.5 9 17.8 9M14.2 14C16.2 14 16.5 9 17.8 9"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
              <span className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white font-display whitespace-nowrap">
                Focus Studio
              </span>
            </div>

            <div className="hidden md:flex items-center gap-5">
              {(Object.keys(PRESET_CONFIG) as WorkflowPreset[]).map((key) => {
                const active = preset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPreset(key)}
                    className={`text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors whitespace-nowrap ${
                      active
                        ? 'text-slate-950 dark:text-white underline underline-offset-4'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {PRESET_CONFIG[key].label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={onOpenTimerView}
                className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
              >
                Timers
              </button>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onOpenBrainDump}
                className="hidden sm:inline-flex text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white whitespace-nowrap"
              >
                Inbox ({openBrainDump.length})
              </button>
              <button
                type="button"
                onClick={() => void handleRunAgent()}
                disabled={runningAgent}
                className="h-8 px-4 rounded-full bg-[#FFA1B5] hover:bg-[#FF8FA7] text-slate-900 text-[11px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-1.5 whitespace-nowrap shadow-2xs disabled:opacity-70 transition-colors"
              >
                {runningAgent && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>{runningAgent ? 'Running' : 'Get Started'}</span>
              </button>
            </div>
          </div>

          {/* Centered Subtitle + Dual Pill CTAs matching screenshot */}
          <div className="mt-3 text-center max-w-lg mx-auto space-y-3">
            <p className="text-xs sm:text-[13px] font-medium text-slate-700 dark:text-slate-300">
              You pick the focus on the dial.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleRunAgent()}
                disabled={runningAgent}
                className="h-9 sm:h-10 px-5 rounded-full bg-[#FFA1B5] hover:bg-[#FF8FA7] text-slate-900 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.07em] inline-flex items-center gap-2 whitespace-nowrap shadow-2xs disabled:opacity-70 transition-colors"
              >
                {runningAgent && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{runningAgent ? 'Orchestrating…' : 'Start Building'}</span>
              </button>

              <button
                type="button"
                onClick={handleLaunchSprint}
                className="h-9 sm:h-10 px-5 rounded-full bg-[#DDE0E5] hover:bg-[#D2D6DC] dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.07em] inline-flex items-center gap-2 whitespace-nowrap transition-colors"
              >
                <span>
                  {focusSession
                    ? `Resume ${formatMmSs(focusSession.remainingSeconds)}`
                    : `Start ${recommendedMinutes}m Sprint`}
                </span>
              </button>
            </div>
          </div>

          {/* Mobile Preset Strip (< md) */}
          <div className="mt-3 flex md:hidden items-center justify-center gap-1.5 overflow-x-auto no-scrollbar">
            {(Object.keys(PRESET_CONFIG) as WorkflowPreset[]).map((key) => {
              const active = preset === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPreset(key)}
                  className={`h-7 px-3 rounded-full text-[10.5px] font-semibold uppercase tracking-wider whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-white dark:bg-[#19211E] text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {PRESET_CONFIG[key].label}
                </button>
              );
            })}
          </div>

          {/* Always-Visible Agentic Node & Wire Graph (Scrollable cleanly on narrow phones, edge-to-edge on tablet/desktop) */}
          <div className="mt-3 overflow-x-auto no-scrollbar">
            <div className="relative mx-auto w-[680px] md:w-full max-w-4xl h-[330px] sm:h-[360px] select-none">
              {/* Left Floating Stage Rail (1 / 2 / 3) matching screenshot */}
              <div className="absolute left-1 sm:left-2 top-8 z-20 flex flex-col items-center gap-1.5 rounded-full bg-[#F1F2F4]/95 dark:bg-[#19211E]/95 border border-slate-200/70 dark:border-slate-800 px-1.5 py-2 shadow-xs">
                {([1, 2, 3] as StudioStage[]).map((stage) => {
                  const isActive = activeStage === stage;
                  return (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => handleStageSelect(stage)}
                      title={`Stage ${stage}`}
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-num transition-colors ${
                        isActive
                          ? 'font-extrabold text-slate-950 dark:text-white bg-white dark:bg-slate-800 shadow-2xs'
                          : 'font-medium text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                      }`}
                    >
                      {stage}
                    </button>
                  );
                })}
              </div>

              {/* Crisp SVG Bezier Wires */}
              <svg
                viewBox="0 0 900 360"
                className="absolute inset-0 h-full w-full pointer-events-none"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {/* Trigger Node 1 (right edge at x=225, y=88) -> Focus Agent left port (x=435, y=155) */}
                <path
                  d="M 225 88 C 332 88, 342 155, 435 155"
                  fill="none"
                  stroke={
                    selectedNode === 'goals-notes' || activeStage === 1 || runningAgent
                      ? '#1E293B'
                      : '#CBD5E1'
                  }
                  strokeOpacity={activeStage === 1 || runningAgent ? 0.65 : 0.85}
                  strokeWidth="1.6"
                />
                {/* Trigger Node 2 (right edge at x=225, y=218) -> Focus Agent left port (x=435, y=155) */}
                <path
                  d="M 225 218 C 332 218, 342 155, 435 155"
                  fill="none"
                  stroke={
                    selectedNode === 'shield-energy' || activeStage === 1 || runningAgent
                      ? '#1E293B'
                      : '#CBD5E1'
                  }
                  strokeOpacity={activeStage === 1 || runningAgent ? 0.65 : 0.85}
                  strokeWidth="1.6"
                />
                {/* Focus Agent right port (x=627, y=155) -> (+) Add node (x=714, y=155) */}
                <path
                  d="M 627 155 L 714 155"
                  fill="none"
                  stroke="#CBD5E1"
                  strokeWidth="1.6"
                />

                {/* 4 Bottom Diamond Ports -> 4 Circular Output Tool Nodes (Curved Dashed) */}
                <path
                  d="M 468 192 C 468 232, 370 236, 370 272"
                  fill="none"
                  stroke={selectedNode === 'tasks' ? '#10B981' : '#CBD5E1'}
                  strokeWidth="1.6"
                  strokeDasharray="4 4"
                />
                <path
                  d="M 510 192 C 510 232, 476 236, 476 272"
                  fill="none"
                  stroke={selectedNode === 'timer' ? palette.primary : '#CBD5E1'}
                  strokeWidth="1.6"
                  strokeDasharray="4 4"
                />
                <path
                  d="M 552 192 C 552 232, 588 236, 588 272"
                  fill="none"
                  stroke={selectedNode === 'shield' ? '#F59E0B' : '#CBD5E1'}
                  strokeWidth="1.6"
                  strokeDasharray="4 4"
                />
                <path
                  d="M 594 192 C 594 232, 704 236, 704 272"
                  fill="none"
                  stroke={selectedNode === 'share' ? '#6366F1' : '#CBD5E1'}
                  strokeWidth="1.6"
                  strokeDasharray="4 4"
                />
              </svg>

              {/* Left Trigger Node 1: D-Shaped Pure Icon Card (Goals & Brain Dump) */}
              <button
                type="button"
                onClick={() => {
                  setSelectedNode('goals-notes');
                  setActiveStage(1);
                  onOpenBrainDump();
                }}
                style={{ left: 'calc(25% - 68px)', top: '56px' }}
                title={`Goals & Brain Dump (${pendingGoals.length} pending, ${openBrainDump.length} notes)`}
                aria-label="Goals and Brain Dump Trigger"
                className={`group absolute z-10 flex h-[64px] w-[68px] items-center justify-center rounded-l-[32px] rounded-r-[10px] bg-[#F3F4F6] dark:bg-[#19211E] border transition-all shadow-[0_3px_14px_rgba(15,23,42,0.045)] hover:-translate-y-0.5 ${
                  selectedNode === 'goals-notes'
                    ? 'border-slate-400 dark:border-slate-500 ring-2 ring-slate-900/10 dark:ring-white/10'
                    : 'border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <Target className="w-6 h-6 text-[#EA4335]" />
                <span className="absolute -right-[4px] top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-slate-600 dark:bg-slate-300" />
              </button>

              {/* Left Trigger Node 2: D-Shaped Pure Icon Card (Shield & Streak) */}
              <button
                type="button"
                onClick={() => {
                  setSelectedNode('shield-energy');
                  setActiveStage(1);
                  onOpenShield();
                }}
                style={{ left: 'calc(25% - 68px)', top: '186px' }}
                title={`Shield & Streak (${streak}d streak, ${focusMinutesToday}m focus)`}
                aria-label="Shield and Streak Trigger"
                className={`group absolute z-10 flex h-[64px] w-[68px] items-center justify-center rounded-l-[32px] rounded-r-[10px] bg-[#F3F4F6] dark:bg-[#19211E] border transition-all shadow-[0_3px_14px_rgba(15,23,42,0.045)] hover:-translate-y-0.5 ${
                  selectedNode === 'shield-energy'
                    ? 'border-slate-400 dark:border-slate-500 ring-2 ring-slate-900/10 dark:ring-white/10'
                    : 'border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <Flame className="w-6 h-6 text-slate-900 dark:text-amber-400" />
                <span className="absolute -right-[4px] top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-slate-600 dark:bg-slate-300" />
              </button>

              {/* Center Node: Clean Rectangular AI / Focus Agent Card */}
              <div
                style={{ left: '48.3%', top: '119px', width: '21.3%' }}
                className={`absolute z-10 h-[72px] flex items-center rounded-xl bg-[#F3F4F6] dark:bg-[#19211E] border px-2.5 sm:px-3.5 shadow-[0_6px_22px_rgba(15,23,42,0.055)] transition-all ${
                  selectedNode === 'agent' || runningAgent
                    ? 'border-slate-400 dark:border-slate-600'
                    : 'border-slate-200/90 dark:border-slate-800'
                }`}
              >
                {/* Left Input Port Dot */}
                <span className="absolute -left-[4px] top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-slate-600 dark:bg-slate-300" />
                {/* Right Output Port Dot */}
                <span className="absolute -right-[4px] top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-slate-600 dark:bg-slate-300" />

                <button
                  type="button"
                  onClick={() => void handleRunAgent()}
                  disabled={runningAgent}
                  className="w-full flex items-center justify-center gap-2.5 text-left"
                >
                  {runningAgent ? (
                    <Loader2 className="w-5 h-5 animate-spin text-slate-800 dark:text-white shrink-0" />
                  ) : (
                    <Bot className="w-6 h-6 text-slate-900 dark:text-white shrink-0" />
                  )}
                  <span className="text-[13px] font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap">
                    {runningAgent ? 'Planning…' : 'Focus Agent'}
                  </span>
                </button>

                {/* 4 Bottom Diamond Ports */}
                <div className="absolute -bottom-[5px] left-0 right-0 flex items-center justify-around px-3 pointer-events-none">
                  {outputNodes.map((tool) => (
                    <span
                      key={tool.id}
                      className="h-2.5 w-2.5 rotate-45 rounded-[1.5px]"
                      style={{
                        backgroundColor:
                          selectedNode === tool.id ? tool.accent : '#6B7280',
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Right (+) Quick Add Node */}
              <button
                type="button"
                onClick={() => {
                  setSelectedNode('agent');
                  setActiveStage(3);
                  taskInputRef.current?.focus();
                }}
                style={{ left: '79.3%', top: '141px' }}
                title="Add custom sprint deliverable"
                aria-label="Add sprint deliverable"
                className="absolute z-10 flex h-7 w-7 items-center justify-center rounded-md bg-[#E5E7EB]/85 dark:bg-slate-800 border border-slate-300/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>

              {/* 4 Pure Circular Tool / Output Nodes */}
              {[
                { node: outputNodes[0], left: '41.1%' },
                { node: outputNodes[1], left: '52.9%' },
                { node: outputNodes[2], left: '65.3%' },
                { node: outputNodes[3], left: '78.2%' },
              ].map(({ node, left }) => {
                const Icon = node.icon;
                const selected = selectedNode === node.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={node.onClick}
                    title={node.label}
                    aria-label={node.label}
                    style={{ left, top: '266px' }}
                    className="group absolute z-10 flex -translate-x-1/2 items-center justify-center"
                  >
                    <span
                      className={`flex h-13 w-13 sm:h-14 sm:w-14 items-center justify-center rounded-full bg-[#F3F4F6] dark:bg-[#19211E] border transition-all shadow-[0_4px_16px_rgba(15,23,42,0.05)] group-hover:-translate-y-0.5 ${
                        selected
                          ? 'ring-2 ring-offset-2 ring-offset-[#FAFAFC] dark:ring-offset-[#111614]'
                          : 'border-slate-200/80 dark:border-slate-800'
                      }`}
                      style={
                        selected
                          ? ({
                              borderColor: node.accent,
                              '--tw-ring-color': node.accent,
                            } as React.CSSProperties)
                          : undefined
                      }
                    >
                      <Icon className="w-5 h-5" style={{ color: node.accent }} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quiet Contextual Caption Line inside bottom of Canvas */}
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 px-1 text-[11.5px] text-slate-500 dark:text-slate-400">
            <span className="truncate">{activeNodeDescription}</span>
            <div className="flex items-center gap-3 shrink-0 font-num">
              <span>{pendingGoals.length} goals</span>
              <span aria-hidden="true">·</span>
              <span>{openBrainDump.length} notes</span>
              <span aria-hidden="true">·</span>
              <span>{focusMinutesToday}m today</span>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Single-Elevation Execution Workspace Below Canvas */}
      <section
        ref={workspaceRef}
        className="rounded-[24px] bg-[#FAFBF9] dark:bg-[#171E1B] border border-slate-200/70 dark:border-slate-800/80 p-4 sm:p-6 shadow-[0_2px_16px_rgba(15,23,42,0.03)] space-y-5"
      >
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white font-display">
                {recommendedGoal
                  ? `Sprint Target: ${recommendedGoal.title}`
                  : 'Sprint Execution Workspace'}
              </h2>
            </div>

            {actionFeedback && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{actionFeedback}</span>
              </span>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleRunAgent();
            }}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <input
              type="text"
              value={directive}
              maxLength={240}
              onChange={(e) => setDirective(e.target.value)}
              placeholder={PRESET_CONFIG[preset].defaultDirective}
              className="flex-1 min-w-0 h-11 rounded-xl bg-[#EEF2EF] dark:bg-slate-900 px-3.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2"
              style={{ '--tw-ring-color': palette.primary } as React.CSSProperties}
            />
            <button
              type="submit"
              disabled={runningAgent}
              className="h-11 px-5 rounded-xl text-xs font-bold text-white inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 hover:opacity-95 disabled:opacity-70"
              style={{ backgroundColor: palette.primary }}
            >
              {runningAgent ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{runningAgent ? 'Running Agent…' : 'Generate Sprint Plan'}</span>
            </button>
          </form>

          {agentError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 px-3.5 py-2.5 flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{agentError}</span>
            </div>
          )}
        </div>

        {plan && (
          <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800/80 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Agent Briefing · {recommendedMinutes}m Sprint
              </div>
              <button
                type="button"
                onClick={handleLaunchSprint}
                className="h-8 px-3 rounded-lg text-[11px] font-bold text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                style={{ backgroundColor: palette.primary }}
              >
                <Timer className="w-3.5 h-3.5" />
                <span>Start {recommendedMinutes}m Focus</span>
              </button>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {plan.planSummary}
            </p>
            {plan.shieldAction && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Shield note: {plan.shieldAction}
              </p>
            )}
          </div>
        )}

        <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800/80 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Deliverables Checklist */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Sprint Deliverables
              </div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 font-num">
                {completedDeliverablesCount}/{deliverables.length} shipped
              </span>
            </div>

            <form onSubmit={handleAddDeliverable} className="flex items-center gap-2">
              <input
                ref={taskInputRef}
                type="text"
                value={newTaskInput}
                maxLength={120}
                onChange={(e) => setNewTaskInput(e.target.value)}
                placeholder="Add a concrete sprint deliverable…"
                className="flex-1 min-w-0 h-10 rounded-xl bg-[#EEF2EF] dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                className="h-10 px-3.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </form>

            {deliverables.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300/80 dark:border-slate-700 p-4 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
                <span>
                  {habits.length === 0
                    ? 'Create a goal or click Start Building to populate your sprint checklist.'
                    : 'No deliverables queued yet. Click Start Building or import Brain Dump notes.'}
                </span>
                {habits.length === 0 ? (
                  <button
                    type="button"
                    onClick={onOpenCreateGoal}
                    className="h-8 px-3 rounded-lg text-[11px] font-bold text-white inline-flex items-center gap-1 whitespace-nowrap"
                    style={{ backgroundColor: palette.primary }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Goal</span>
                  </button>
                ) : (
                  openBrainDump.length > 0 && (
                    <button
                      type="button"
                      onClick={handleImportBrainDump}
                      className="h-8 px-3 rounded-lg text-[11px] font-bold text-white inline-flex items-center gap-1 whitespace-nowrap"
                      style={{ backgroundColor: palette.primary }}
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      <span>
                        Import {openBrainDump.length} Note{openBrainDump.length === 1 ? '' : 's'}
                      </span>
                    </button>
                  )
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {deliverables.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#EEF2EF]/80 dark:bg-slate-900/75 px-3 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => toggleDeliverable(task.id)}
                      className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          task.done
                            ? 'border-transparent text-white'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                        }`}
                        style={task.done ? { backgroundColor: palette.primary } : undefined}
                      >
                        {task.done && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <span
                        className={`text-xs font-medium truncate ${
                          task.done
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {task.text}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeDeliverable(task.id)}
                      aria-label="Remove deliverable"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-rose-500 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 4 Tool Node Shortcuts */}
          <div className="lg:col-span-5 space-y-2">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Connected Tool Nodes
            </div>

            <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80 rounded-xl bg-[#EEF2EF]/60 dark:bg-slate-900/60">
              <button
                type="button"
                onClick={handleImportBrainDump}
                className="w-full p-3 flex items-center justify-between gap-2 text-left hover:bg-[#EEF2EF] dark:hover:bg-slate-800/70 transition-colors rounded-t-xl"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <ListChecks className="w-4 h-4 text-emerald-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      Triage Brain Dump Notes
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-num">
                      {openBrainDump.length > 0
                        ? `${openBrainDump.length} open capture${openBrainDump.length === 1 ? '' : 's'}`
                        : 'Open Brain Dump inbox'}
                    </div>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={handleLaunchSprint}
                className="w-full p-3 flex items-center justify-between gap-2 text-left hover:bg-[#EEF2EF] dark:hover:bg-slate-800/70 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Timer className="w-4 h-4 shrink-0" style={{ color: palette.primary }} />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      Launch {recommendedMinutes}m Focus Timer
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {recommendedGoal ? recommendedGoal.title : 'Deep work session'}
                    </div>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={handleShieldOrLogAction}
                className="w-full p-3 flex items-center justify-between gap-2 text-left hover:bg-[#EEF2EF] dark:hover:bg-slate-800/70 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {recommendedGoal ? `Log +1 on ${recommendedGoal.title}` : 'Open Focus Shield'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-num">
                      {isDistractionsUnlocked
                        ? 'Shield reward unlocked'
                        : `${pendingImportantCount} priority goal${pendingImportantCount === 1 ? '' : 's'} gated`}
                    </div>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={handleShareWin}
                className="w-full p-3 flex items-center justify-between gap-2 text-left hover:bg-[#EEF2EF] dark:hover:bg-slate-800/70 transition-colors rounded-b-xl"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Send className="w-4 h-4 text-indigo-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      Share Win to Community Threads
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {plan?.communityShareDraft || 'Publish a concise sprint recap'}
                    </div>
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
