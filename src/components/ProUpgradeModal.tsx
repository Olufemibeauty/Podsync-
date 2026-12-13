import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Check,
  Clock,
  Crown,
  Palette,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  PRO_COMPARISON_ROWS,
  PRO_PRICING,
  PRO_REASON_COPY,
  ProFeatureReason,
  computeFocusRoi,
} from '../lib/proFeatures';
import { BillingCycle, RingPalette } from '../types/habit';

interface ProUpgradeModalProps {
  open: boolean;
  reason: ProFeatureReason;
  isPro: boolean;
  currentBillingCycle: BillingCycle;
  proTrialEndsAtMs: number;
  weeklyUrgeCount: number;
  weeklyFocusMinutes: number;
  palette: RingPalette;
  onClose: () => void;
  onActivatePro: (cycle: BillingCycle) => Promise<void>;
  onDowngradeToFree: () => Promise<void>;
}

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  open,
  reason,
  isPro,
  currentBillingCycle,
  proTrialEndsAtMs,
  weeklyUrgeCount,
  weeklyFocusMinutes,
  palette,
  onClose,
  onActivatePro,
  onDowngradeToFree,
}) => {
  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>(currentBillingCycle || 'annual');
  const [weeklyHoursSaved, setWeeklyHoursSaved] = useState<number>(6);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelectedCycle(currentBillingCycle || 'annual');
    const suggested = Math.max(
      4,
      Math.min(18, Math.round(4 + weeklyUrgeCount * 0.5 + weeklyFocusMinutes / 90))
    );
    setWeeklyHoursSaved(suggested);
  }, [open, currentBillingCycle, weeklyUrgeCount, weeklyFocusMinutes]);

  if (!open) return null;

  const reasonCopy = PRO_REASON_COPY[reason] || PRO_REASON_COPY.general;
  const roi = computeFocusRoi(weeklyHoursSaved, selectedCycle);
  const trialDateText =
    proTrialEndsAtMs > Date.now()
      ? new Date(proTrialEndsAtMs).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        })
      : null;

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await onActivatePro(selectedCycle);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitchFree = async () => {
    setSubmitting(true);
    try {
      await onDowngradeToFree();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const highlightPillars = [
    { icon: ShieldCheck, label: 'Strict & Scheduled Lock', desc: 'Unlimited blocked sites, zero bypass' },
    { icon: BarChart3, label: '84-Day Focus Heatmap', desc: 'Peak energy window + 30d trends' },
    { icon: Palette, label: 'Signature Ring Themes', desc: 'Cobalt & Amber + Violet & Coral' },
    { icon: Volume2, label: 'Full Studio Audio', desc: 'Brown noise, drone & fullscreen' },
    { icon: Snowflake, label: '3x Streak Freeze Vault', desc: '+2 bonus freezes immediately' },
    { icon: Sparkles, label: 'Unlimited Habit Chains', desc: 'Stack unlimited goals for 2x XP' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[540px] max-h-[93vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#FAFBF9] dark:bg-[#171E1B] border border-white/80 dark:border-slate-800 p-5 sm:p-7 shadow-2xl space-y-5 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mx-auto -mt-1 mb-2" />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close PodSync Pro details"
          className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Hero Value Header */}
        <div className="pr-8">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs"
              style={{
                background: `linear-gradient(135deg, ${palette.primary}, ${palette.secondary})`,
              }}
            >
              <Crown className="w-5 h-5" />
            </span>
            <div className="text-[11px] font-bold tracking-[0.14em] uppercase" style={{ color: palette.primary }}>
              PodSync Pro {isPro ? '· Active' : '· 4-Day Free Trial'}
            </div>
          </div>

          <h2 className="mt-3 text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white font-display leading-snug">
            {reasonCopy.title}
          </h2>
          <p className="mt-1.5 text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 leading-relaxed">
            {reasonCopy.subtitle}
          </p>
        </div>

        {/* Billing Cycle Selector */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setSelectedCycle('annual')}
            className={`rounded-2xl p-3.5 text-left transition-all border ${
              selectedCycle === 'annual'
                ? 'bg-white dark:bg-slate-900 shadow-sm border-slate-900 dark:border-white'
                : 'bg-[#EEF2EF] dark:bg-slate-900/60 border-transparent hover:bg-white/80 dark:hover:bg-slate-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white">Annual Plan</span>
              <span
                className="text-[11px] font-extrabold whitespace-nowrap"
                style={{ color: palette.primary }}
              >
                {PRO_PRICING.annual.saveLabel}
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-1 font-num">
              <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
                {PRO_PRICING.annual.monthlyLabel}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">/mo</span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400 font-num">
              Billed {PRO_PRICING.annual.billedLabel}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedCycle('monthly')}
            className={`rounded-2xl p-3.5 text-left transition-all border ${
              selectedCycle === 'monthly'
                ? 'bg-white dark:bg-slate-900 shadow-sm border-slate-900 dark:border-white'
                : 'bg-[#EEF2EF] dark:bg-slate-900/60 border-transparent hover:bg-white/80 dark:hover:bg-slate-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white">Monthly Plan</span>
              <span className="text-[11px] font-semibold text-slate-400 whitespace-nowrap">
                {PRO_PRICING.monthly.saveLabel}
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-1 font-num">
              <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
                {PRO_PRICING.monthly.monthlyLabel}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">/mo</span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400 font-num">
              {PRO_PRICING.monthly.billedLabel}
            </div>
          </button>
        </div>

        {/* Interactive Focus ROI Calculator */}
        <div className="rounded-2xl bg-[#EEF2EF] dark:bg-slate-900/80 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
              <Clock className="w-3.5 h-3.5" style={{ color: palette.primary }} />
              <span>Your Time Reclaimed Calculator</span>
            </span>
            <span className="text-xs font-extrabold font-num" style={{ color: palette.primary }}>
              {roi.weeklyHours}h/wk saved
            </span>
          </div>

          <input
            type="range"
            min={2}
            max={20}
            step={1}
            value={weeklyHoursSaved}
            onChange={(e) => setWeeklyHoursSaved(Number(e.target.value))}
            aria-label="Estimated weekly hours saved from distractions"
            className="w-full cursor-pointer"
            style={{ accentColor: palette.primary }}
          />

          <div className="grid grid-cols-3 gap-2 pt-0.5 text-center">
            <div className="rounded-xl bg-white/90 dark:bg-slate-800/80 px-2.5 py-2">
              <div className="text-base font-extrabold text-slate-900 dark:text-white font-num">
                {roi.yearlyHours}h
              </div>
              <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
                Reclaimed / yr
              </div>
            </div>
            <div className="rounded-xl bg-white/90 dark:bg-slate-800/80 px-2.5 py-2">
              <div className="text-base font-extrabold text-slate-900 dark:text-white font-num">
                {roi.fullDaysSaved}d
              </div>
              <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
                Full 24h days
              </div>
            </div>
            <div className="rounded-xl bg-white/90 dark:bg-slate-800/80 px-2.5 py-2">
              <div className="text-base font-extrabold font-num" style={{ color: palette.primary }}>
                ${roi.costPerHour.toFixed(2)}
              </div>
              <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
                Cost / hr won
              </div>
            </div>
          </div>
        </div>

        {/* Pro Pillars Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {highlightPillars.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-2xl bg-white/85 dark:bg-slate-900/60 px-3.5 py-3 flex items-start gap-2.5"
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: palette.softPrimary, color: palette.primary }}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {item.desc}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Free vs Pro Comparison Table */}
        <div className="rounded-2xl bg-white/85 dark:bg-slate-900/60 overflow-hidden divide-y divide-slate-200/60 dark:divide-slate-800">
          <div className="grid grid-cols-[1.4fr_0.8fr_0.9fr] gap-2 px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <span>Capability</span>
            <span className="text-right">Free</span>
            <span className="text-right" style={{ color: palette.primary }}>
              Pro
            </span>
          </div>
          {PRO_COMPARISON_ROWS.map((row) => (
            <div
              key={row.feature}
              className="grid grid-cols-[1.4fr_0.8fr_0.9fr] gap-2 px-3.5 py-2.5 items-center text-xs"
            >
              <span className="font-medium text-slate-700 dark:text-slate-200 leading-snug">
                {row.feature}
              </span>
              <span className="text-right text-slate-400 dark:text-slate-500 font-num text-[11px]">
                {row.free}
              </span>
              <span className="text-right font-bold text-slate-900 dark:text-white font-num text-[11px] inline-flex items-center justify-end gap-1">
                <Check className="w-3 h-3 shrink-0" style={{ color: palette.primary }} />
                <span>{row.pro}</span>
              </span>
            </div>
          ))}
        </div>

        {/* Action CTA */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleConfirm()}
            className="w-full h-12 rounded-full text-sm font-bold text-white shadow-md hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
            style={{
              background: `linear-gradient(135deg, ${palette.primary}, ${palette.secondary})`,
            }}
          >
            <Crown className="w-4 h-4" />
            <span>
              {isPro
                ? `Keep PodSync Pro (${selectedCycle === 'annual' ? '$3.99/mo' : '$6.99/mo'})`
                : `Start 4-Day Free Trial · ${
                    selectedCycle === 'annual'
                      ? `${PRO_PRICING.annual.monthlyLabel}/mo`
                      : `${PRO_PRICING.monthly.monthlyLabel}/mo`
                  }`}
            </span>
          </button>

          {isPro && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSwitchFree()}
              className="w-full h-10 rounded-full bg-[#EEF2EF] dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700 transition-colors"
            >
              Switch back to Free Plan
            </button>
          )}

          <p className="text-center text-[11px] text-slate-400 dark:text-slate-500 leading-relaxed">
            {isPro && trialDateText
              ? `Pro trial access active through ${trialDateText} · `
              : '4-day free trial · Cancel anytime · '}
            Live card checkout connects via Stripe or App Billing in production.
          </p>
        </div>
      </div>
    </div>
  );
};
