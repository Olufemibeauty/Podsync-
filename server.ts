import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface CoachHabitInput {
  title?: unknown;
  category?: unknown;
  target?: unknown;
  unit?: unknown;
  completed?: unknown;
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '64kb' }));

app.post('/api/ai-coach', async (req: Request, res: Response) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(500).json({
      error: 'AI Coach service is currently unavailable. Please configure the server API key.',
    });
    return;
  }

  try {
    const body = (req.body || {}) as {
      habits?: CoachHabitInput[];
      partnerName?: string | null;
      streak?: number;
    };

    const habits = Array.isArray(body.habits) ? body.habits.slice(0, 30) : [];
    const streak = typeof body.streak === 'number' && Number.isFinite(body.streak) ? Math.max(0, body.streak) : 0;
    const partnerName = typeof body.partnerName === 'string' && body.partnerName.trim()
      ? body.partnerName.trim().slice(0, 40)
      : null;

    const habitSummary = habits.length > 0
      ? habits
          .map((h) => {
            const title = typeof h.title === 'string' ? h.title.slice(0, 48) : 'Goal';
            const category = typeof h.category === 'string' && h.category.trim() ? ` [${h.category.trim().slice(0, 32)}]` : '';
            const target = Number(h.target) || 1;
            const completed = Number(h.completed) || 0;
            const unit = typeof h.unit === 'string' ? h.unit.slice(0, 16) : 'pts';
            return `- ${title}${category}: ${completed}/${target} ${unit}`;
          })
          .join('\n')
      : '- No active habits created yet';

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const prompt = `User current streak: ${streak} days.
${partnerName ? `Accountability pod partner: ${partnerName}` : 'Mode: Solo'}
Today's habits:
${habitSummary}

Give a concise, energetic, actionable 3-paragraph productivity coaching note tailored to these exact habits and categories. Include one immediate 15-minute next action.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a practical, encouraging productivity coach for a daily habit tracker. Keep advice concrete, concise, and grounded in the user goals.',
      },
    });

    const text = (response.text || '').trim();
    if (!text) {
      res.status(502).json({ error: 'Coach returned an empty response. Please try again.' });
      return;
    }

    res.json({ advice: text });
  } catch (err) {
    console.error('AI Coach endpoint error:', err);
    const message = err instanceof Error ? err.message : 'Unable to reach AI Coach right now.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/focus-agent', async (req: Request, res: Response) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(500).json({
      error: 'Focus Agent is currently unavailable. Please configure GEMINI_API_KEY on the server.',
    });
    return;
  }

  try {
    const body = (req.body || {}) as {
      directive?: unknown;
      preset?: unknown;
      habits?: (CoachHabitInput & { importance?: unknown })[];
      brainDumpItems?: { text?: unknown; done?: unknown }[];
      streak?: unknown;
      focusMinutes?: unknown;
      isShieldUnlocked?: unknown;
      partnerName?: unknown;
    };

    const directive =
      typeof body.directive === 'string' ? body.directive.trim().slice(0, 280) : '';
    const preset =
      typeof body.preset === 'string' &&
      ['morning', 'deep-build', 'backlog-clear', 'custom'].includes(body.preset)
        ? body.preset
        : 'morning';
    const habits = Array.isArray(body.habits) ? body.habits.slice(0, 30) : [];
    const brainDumpItems = Array.isArray(body.brainDumpItems)
      ? body.brainDumpItems.slice(0, 20)
      : [];
    const streak =
      typeof body.streak === 'number' && Number.isFinite(body.streak)
        ? Math.max(0, body.streak)
        : 0;
    const focusMinutes =
      typeof body.focusMinutes === 'number' && Number.isFinite(body.focusMinutes)
        ? Math.max(0, body.focusMinutes)
        : 0;
    const isShieldUnlocked = Boolean(body.isShieldUnlocked);
    const partnerName =
      typeof body.partnerName === 'string' && body.partnerName.trim()
        ? body.partnerName.trim().slice(0, 40)
        : null;

    const habitContext =
      habits.length > 0
        ? habits
            .map((h) => {
              const title = typeof h.title === 'string' ? h.title.slice(0, 60) : 'Goal';
              const category =
                typeof h.category === 'string' && h.category.trim()
                  ? ` [${h.category.trim().slice(0, 32)}]`
                  : '';
              const priority = h.importance === 'important' ? ' (PRIORITY)' : '';
              const target = Number(h.target) || 1;
              const completed = Number(h.completed) || 0;
              const unit = typeof h.unit === 'string' ? h.unit.slice(0, 16) : 'pts';
              return `- ${title}${category}${priority}: ${completed}/${target} ${unit}`;
            })
            .join('\n')
        : '- No active habit goals yet';

    const openBrainDump = brainDumpItems
      .filter((b) => !b.done && typeof b.text === 'string' && b.text.trim())
      .map((b) => `- ${String(b.text).trim().slice(0, 120)}`)
      .join('\n');

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const prompt = `Orchestrate a crisp single-sprint productivity execution plan for this user.
Workflow mode preset: ${preset}
User custom directive: ${directive || 'Help me make decisive, visible progress right now.'}
Current streak: ${streak} days | Deep focus today: ${focusMinutes} minutes | Shield status: ${isShieldUnlocked ? 'Unlocked (reward earned)' : 'Locked (guarding focus)'}
Pod partner: ${partnerName || 'Solo'}

Active Goals:
${habitContext}

Open Brain Dump Captures:
${openBrainDump || '- None pending'}

Produce a concrete execution plan:
- planSummary: 2 concise sentences describing what to focus on first and why.
- recommendedGoalTitle: exact title of the highest-leverage pending habit above (or a clear 3-5 word sprint title if none exist).
- recommendedMinutes: choose 15, 25, or 50 based on task scope and preset.
- deliverables: exactly 3 concrete, actionable sprint checklist items (under 75 chars each, starting with a strong verb).
- shieldAction: 1 short sentence explaining how to pair Focus Shield or habit logging with this sprint.
- communityShareDraft: 1 concise first-person win post (under 140 chars) the user can publish to Community Threads once finished.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are the Productivity Agent orchestrating a visual focus workflow. Return strictly grounded, concrete, zero-fluff operational output.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            planSummary: { type: Type.STRING },
            recommendedGoalTitle: { type: Type.STRING },
            recommendedMinutes: { type: Type.INTEGER },
            deliverables: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            shieldAction: { type: Type.STRING },
            communityShareDraft: { type: Type.STRING },
          },
          required: [
            'planSummary',
            'recommendedGoalTitle',
            'recommendedMinutes',
            'deliverables',
            'shieldAction',
            'communityShareDraft',
          ],
        },
      },
    });

    const rawText = (response.text || '').trim();
    if (!rawText) {
      res.status(502).json({ error: 'Focus Agent returned an empty plan. Please try again.' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      planSummary?: unknown;
      recommendedGoalTitle?: unknown;
      recommendedMinutes?: unknown;
      deliverables?: unknown;
      shieldAction?: unknown;
      communityShareDraft?: unknown;
    };

    const allowedMins = [15, 25, 50];
    const rawMins = Number(parsed.recommendedMinutes);
    const recommendedMinutes = allowedMins.includes(rawMins)
      ? rawMins
      : rawMins >= 40
      ? 50
      : rawMins <= 18
      ? 15
      : 25;

    const deliverables = Array.isArray(parsed.deliverables)
      ? parsed.deliverables
          .map((d) => String(d || '').trim().slice(0, 100))
          .filter(Boolean)
          .slice(0, 5)
      : [];

    res.json({
      plan: {
        planSummary: String(parsed.planSummary || '').trim().slice(0, 360),
        recommendedGoalTitle: String(parsed.recommendedGoalTitle || 'Deep Focus Sprint')
          .trim()
          .slice(0, 80),
        recommendedMinutes,
        deliverables:
          deliverables.length > 0
            ? deliverables
            : [
                'Clear highest-priority inbox note into action',
                'Complete one uninterrupted 25m work block',
                'Log progress and lock in daily streak',
              ],
        shieldAction: String(parsed.shieldAction || '').trim().slice(0, 200),
        communityShareDraft: String(parsed.communityShareDraft || '').trim().slice(0, 180),
      },
    });
  } catch (err) {
    console.error('Focus Agent endpoint error:', err);
    const message =
      err instanceof Error ? err.message : 'Unable to run Focus Studio Agent right now.';
    res.status(502).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PodSync server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
