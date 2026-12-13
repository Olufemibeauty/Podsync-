import React, { useState } from 'react';
import {
  Award,
  ChevronDown,
  Flame,
  Footprints,
  Share2,
  Snowflake,
  Star,
  Sun,
  Target,
  Users,
  Zap,
} from 'lucide-react';
import { BADGE_CATALOG, computeLevelFromXp } from '../lib/gamification';
import { BadgeDefinition, RingPalette, VALIDATION_LIMITS } from '../types/habit';

interface StreakModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  currentStreak: number;
  bestStreak: number;
  xp: number;
  unlockedBadges: string[];
  streakFreezes: number;
  canFreezeYesterday: boolean;
  canFreezeToday?: boolean;
  onApplyFreeze: () => Promise<void>;
  onApplyTodayFreeze?: () => Promise<void>;
  onRedeemFreezeWithXp: () => Promise<void>;
  onOpenShareCard?: () => void;
  palette: RingPalette;
}

function renderBadgeIcon(icon: BadgeDefinition['icon']) {
  switch (icon) {
    case 'flame':
      return <Flame className="w-4 h-4" />;
    case 'star':
      return <Star className="w-4 h-4" />;
    case 'zap':
      return <Zap className="w-4 h-4" />;
    case 'award':
      return <Award className="w-4 h-4" />;
    case 'users':
      return <Users className="w-4 h-4" />;
    case 'target':
      return <Target className="w-4 h-4" />;
    case 'footprints':
      return <Footprints className="w-4 h-4" />;
    default:
      return <Sun className="w-4 h-4" />;
  }
}

export const StreakModal: React.FC<StreakModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  currentStreak,
  bestStreak,
  xp,
  unlockedBadges,
  streakFreezes,
  canFreezeYesterday,
  canFreezeToday = false,
  onApplyFreeze,
  onApplyTodayFreeze,
  onRedeemFreezeWithXp,
  onOpenShareCard,
  palette,
}) => {
  const [showDetails, setShowDetails] = useState(false);

  if (!open) return null;

  const levelInfo = computeLevelFromXp(xp);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 backdrop-blur-[2px] p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[360px] rounded-[32px] bg-[#FAFBF9] dark:bg-[#171E1B] p-7 shadow-[0_24px_60px_rgba(15,23,42,0.18)] text-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal Flame & Headline */}
        <div className="mx-auto flex h-12 w-12 items-center justify-center">
          <Flame className="w-9 h-9 text-amber-500 fill-amber-500" />
        </div>

        <h2 className="mt-2.5 text-[24px] font-extrabold tracking-tight text-slate-900 dark:text-white font-display">
          {title || `${currentStreak} Day Streak`}
        </h2>

        <p className="mt-2.5 text-[13px] text-slate-500 dark:text-slate-400 leading-relaxed max-w-[260px] mx-auto">
          {subtitle}
        </p>

        {/* Yesterday Streak Freeze Prompt */}
        {canFreezeYesterday && (
          <div className="mt-4 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-800/60 p-3 text-left space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-900 dark:text-sky-200">
              <Snowflake className="w-4 h-4 text-sky-500 shrink-0" />
              <span>Missed yesterday? Protect your streak</span>
            </div>
            <button
              type="button"
              onClick={() => void onApplyFreeze()}
              className="w-full h-10 rounded-xl bg-sky-600 text-white text-xs font-bold hover:bg-sky-700 transition-colors"
            >
              Use 1 Streak Freeze ({streakFreezes} left)
            </button>
          </div>
        )}

        {/* Today Evening Streak Rescue Freeze Prompt */}
        {!canFreezeYesterday && canFreezeToday && onApplyTodayFreeze && (
          <div className="mt-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 p-3 text-left space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
              <Snowflake className="w-4 h-4 text-amber-500 shrink-0" />
              <span>Protect today before midnight</span>
            </div>
            <button
              type="button"
              onClick={() => void onApplyTodayFreeze()}
              className="w-full h-10 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition-colors"
            >
              Freeze Today ({streakFreezes} left)
            </button>
          </div>
        )}

        {/* Pill CTA */}
        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full h-12 rounded-full font-bold text-sm text-white shadow-sm hover:opacity-95 active:scale-[0.98] transition-all font-display"
          style={{ backgroundColor: palette.primary }}
        >
          Let&apos;s go
        </button>

        {onOpenShareCard && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenShareCard();
            }}
            className="mt-2.5 w-full h-10 rounded-full bg-[#EEF2EF] dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share Streak Card</span>
          </button>
        )}

        {/* Expandable XP, Freezes & Badges Drawer */}
        <button
          type="button"
          onClick={() => setShowDetails((v) => !v)}
          className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
        >
          <span>
            Level {levelInfo.level} · {xp.toLocaleString()} XP · {streakFreezes} Freeze
            {streakFreezes === 1 ? '' : 's'}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${showDetails ? 'rotate-180' : ''}`}
          />
        </button>

        {showDetails && (
          <div className="mt-4 pt-4 border-t border-slate-200/70 dark:border-slate-800 text-left space-y-3">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>{levelInfo.title}</span>
                <span className="font-num text-slate-400">Best: {bestStreak}d</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${levelInfo.progressPercent}%`,
                    backgroundColor: palette.primary,
                  }}
                />
              </div>
            </div>

            {/* Streak Freeze Shop / Inventory */}
            <div className="rounded-xl bg-[#EEF2EF] dark:bg-slate-900 p-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Snowflake className="w-4 h-4 text-sky-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100 font-num">
                    {streakFreezes}/{VALIDATION_LIMITS.MAX_STREAK_FREEZES} Freezes
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    +1 earned every 7-day streak
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={xp < 150 || streakFreezes >= VALIDATION_LIMITS.MAX_STREAK_FREEZES}
                onClick={() => void onRedeemFreezeWithXp()}
                className="h-8 px-2.5 rounded-lg bg-white dark:bg-slate-800 text-[11px] font-bold text-slate-800 dark:text-slate-100 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                +1 (150 XP)
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
              {BADGE_CATALOG.map((badge) => {
                const unlocked = unlockedBadges.includes(badge.id);
                return (
                  <div
                    key={badge.id}
                    className={`flex items-center gap-2 rounded-xl p-2 ${
                      unlocked
                        ? 'bg-white dark:bg-slate-900 shadow-xs'
                        : 'bg-slate-100/70 dark:bg-slate-900/30 opacity-45'
                    }`}
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
                      style={{
                        backgroundColor: unlocked ? palette.softPrimary : 'rgba(148,163,184,0.16)',
                        color: unlocked ? palette.primary : '#94A3B8',
                      }}
                    >
                      {renderBadgeIcon(badge.icon)}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {badge.title}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
