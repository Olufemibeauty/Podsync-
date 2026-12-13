import React, { useEffect, useState } from 'react';
import { ArrowRight, RefreshCw, X } from 'lucide-react';
import { DailyMotivationIcon } from './DailyMotivationIcon';
import {
  MOTIVATIONAL_CARDS,
  MotivationalCard,
  getDailyMotivationIndex,
} from '../lib/motivationalCards';
import { RingPalette } from '../types/habit';

interface MotivationalCardModalProps {
  open: boolean;
  todayKey: string;
  currentStreak: number;
  palette: RingPalette;
  onClose: () => void;
}

const CATEGORY_LABEL: Record<MotivationalCard['category'], string> = {
  focus: 'Focus',
  deadline: 'Deadline',
  execution: 'Execution',
  discipline: 'Discipline',
};

export const MotivationalCardModal: React.FC<MotivationalCardModalProps> = ({
  open,
  todayKey,
  currentStreak,
  palette,
  onClose,
}) => {
  const [currentIndex, setCurrentIndex] = useState(() => getDailyMotivationIndex(todayKey));

  useEffect(() => {
    if (open) {
      setCurrentIndex(getDailyMotivationIndex(todayKey));
    }
  }, [open, todayKey]);

  if (!open) return null;

  const safeIndex = ((currentIndex % MOTIVATIONAL_CARDS.length) + MOTIVATIONAL_CARDS.length) % MOTIVATIONAL_CARDS.length;
  const card: MotivationalCard = MOTIVATIONAL_CARDS[safeIndex];

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % MOTIVATIONAL_CARDS.length);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[32px] bg-[#FAFBF9] dark:bg-[#171E1B] p-7 shadow-2xl border border-white/80 dark:border-slate-800 relative overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close daily motivation"
          className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <DailyMotivationIcon
            variant="badge"
            primaryColor={palette.primary}
            secondaryColor={palette.secondary}
            size={42}
          />
          <div>
            <div className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white font-display">
              Daily Motivation
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-num">
              {todayKey} · {currentStreak} day streak · {CATEGORY_LABEL[card.category]}
            </div>
          </div>
        </div>

        <div className="my-5 space-y-4 text-center">
          <div
            className="mx-auto h-0.5 w-10 rounded-full"
            style={{ backgroundColor: palette.primary }}
          />
          <blockquote className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-snug font-display px-1 text-balance">
            &ldquo;{card.quote}&rdquo;
          </blockquote>
          <div className="text-sm font-semibold text-slate-500 dark:text-slate-400 font-num">
            — {card.author} · {safeIndex + 1}/{MOTIVATIONAL_CARDS.length}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 bg-[#EEF2EF]/80 dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800 rounded-2xl px-4 py-3.5 leading-relaxed">
            {card.actionPrompt}
          </p>
        </div>

        <div className="pt-4 flex items-center justify-between gap-3 border-t border-slate-200/60 dark:border-slate-800">
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex h-11 items-center gap-1.5 rounded-full bg-white dark:bg-slate-800 px-4 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Another Quote</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 items-center gap-1.5 rounded-full px-5 text-xs font-bold text-white shadow-sm hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
            style={{ backgroundColor: palette.primary }}
          >
            <span>Start Focused Day</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
