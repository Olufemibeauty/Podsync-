import { BrainDumpItem, HabitGoal, PodMemberSummary } from '../types/habit';

export interface FocusAgentPlan {
  planSummary: string;
  recommendedGoalTitle: string;
  recommendedMinutes: number;
  deliverables: string[];
  shieldAction: string;
  communityShareDraft: string;
}

export async function generateProductivityCoachAdvice(
  habits: HabitGoal[],
  todayEntries: Record<string, number>,
  partner: PodMemberSummary | null,
  streak: number
): Promise<string> {
  const response = await fetch('/api/ai-coach', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      habits: habits.map((h) => ({
        title: h.title,
        category: h.category || 'General',
        target: h.target,
        unit: h.unit,
        completed: Number(todayEntries[h.id] || 0),
      })),
      partnerName: partner?.displayName || null,
      streak,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as {
    advice?: string;
    error?: string;
  };

  if (!response.ok || !data.advice) {
    throw new Error(data.error || 'Unable to generate coaching advice right now.');
  }

  return data.advice;
}

export async function runFocusStudioAgent(params: {
  directive: string;
  preset: 'morning' | 'deep-build' | 'backlog-clear' | 'custom';
  habits: HabitGoal[];
  todayEntries: Record<string, number>;
  brainDumpItems: BrainDumpItem[];
  streak: number;
  focusMinutes: number;
  isShieldUnlocked: boolean;
  partner: PodMemberSummary | null;
}): Promise<FocusAgentPlan> {
  const response = await fetch('/api/focus-agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      directive: params.directive,
      preset: params.preset,
      habits: params.habits.map((h) => ({
        title: h.title,
        category: h.category || 'General',
        target: h.target,
        unit: h.unit,
        completed: Number(params.todayEntries[h.id] || 0),
        importance: h.isImportant ? 'important' : 'standard',
      })),
      brainDumpItems: params.brainDumpItems.slice(0, 20).map((b) => ({
        text: b.text,
        done: b.done,
      })),
      streak: params.streak,
      focusMinutes: params.focusMinutes,
      isShieldUnlocked: params.isShieldUnlocked,
      partnerName: params.partner?.displayName || null,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as {
    plan?: FocusAgentPlan;
    error?: string;
  };

  if (!response.ok || !data.plan) {
    throw new Error(data.error || 'Focus Agent workflow failed to generate a sprint plan.');
  }

  return data.plan;
}
