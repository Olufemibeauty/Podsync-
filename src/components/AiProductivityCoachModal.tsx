import React, { useState, useEffect } from 'react';
import { Bot, Sparkles, RefreshCw, X, ArrowRight, Lightbulb } from 'lucide-react';
import { generateProductivityCoachAdvice } from '../lib/aiCoach';
import { HabitGoal, PodMemberSummary, RingPalette } from '../types/habit';

interface AiProductivityCoachModalProps {
  open: boolean;
  habits: HabitGoal[];
  todayEntries: Record<string, number>;
  partner: PodMemberSummary | null;
  streak: number;
  palette: RingPalette;
  onClose: () => void;
  onOpenFocusTimer: () => void;
}

export const AiProductivityCoachModal: React.FC<AiProductivityCoachModalProps> = ({
  open,
  habits,
  todayEntries,
  partner,
  streak,
  palette,
  onClose,
  onOpenFocusTimer,
}) => {
  const [loading, setLoading] = useState(false);
  const [advice, setAdvice] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const fetchAdvice = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await generateProductivityCoachAdvice(habits, todayEntries, partner, streak);
      setAdvice(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate coaching advice.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      void fetchAdvice();
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-[32px] bg-[#FAFBF9] dark:bg-[#171E1B] p-6 shadow-2xl border border-white/80 dark:border-slate-800 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-xs"
              style={{ backgroundColor: palette.primary }}
            >
              <Bot className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white font-display">
                AI Productivity Coach
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Personalized habit &amp; focus guidance
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Coach"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200/60 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 p-5 shadow-xs border border-slate-200/60 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-500">
              <Sparkles className="w-4 h-4" />
              <span>Today’s Coaching Plan</span>
            </div>
            <button
              type="button"
              onClick={() => void fetchAdvice()}
              disabled={loading}
              className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center space-y-3 text-slate-400">
              <RefreshCw className="w-8 h-8 animate-spin" style={{ color: palette.primary }} />
              <p className="text-xs font-medium">Analyzing your habit rings &amp; goals...</p>
            </div>
          ) : error ? (
            <div className="py-6 text-center space-y-3">
              <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
              <button
                type="button"
                onClick={() => void fetchAdvice()}
                className="h-9 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-white"
              >
                Try Again
              </button>
            </div>
          ) : (
            <div className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line font-sans">
              {advice}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFocusTimer();
            }}
            className="h-12 rounded-2xl text-xs font-bold text-white flex items-center justify-center gap-2 shadow-sm"
            style={{ backgroundColor: palette.primary }}
          >
            <span>Start 25m Focus Sprint</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-12 rounded-2xl bg-slate-200/60 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-white"
          >
            Got It, Let's Work
          </button>
        </div>
      </div>
    </div>
  );
};
