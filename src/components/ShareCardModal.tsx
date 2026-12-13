import React, { useEffect, useState } from 'react';
import { Check, Download, Share2, Sparkles, X } from 'lucide-react';
import { formatHabitValue, formatWeekRangeLabel } from '../lib/gamification';
import { DailyLog, HabitGoal, PodMemberSummary, RingPalette, UserProfile } from '../types/habit';

interface ShareCardModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  habits: HabitGoal[];
  todayLog: DailyLog;
  weeklyAvgPercent: number;
  weeklyFocusMinutes: number;
  todayKey: string;
  partner: PodMemberSummary | null;
  palette: RingPalette;
  onShareToCommunity?: (summaryText: string, badge: string) => void;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({
  open,
  onClose,
  profile,
  habits,
  todayLog,
  weeklyAvgPercent,
  weeklyFocusMinutes,
  todayKey,
  partner,
  palette,
  onShareToCommunity,
}) => {
  const [cardTheme, setCardTheme] = useState<'light' | 'dark'>('dark');
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copiedNotice, setCopiedNotice] = useState(false);

  const weekRange = formatWeekRangeLabel(todayKey);

  useEffect(() => {
    if (!open) return;

    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isDark = cardTheme === 'dark';
    const bgMain = isDark ? '#0F1512' : '#EEF3F0';
    const cardBg = isDark ? '#17201C' : '#FAFBF9';
    const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
    const textSecondary = isDark ? '#94A3B8' : '#64748B';
    const trackBg = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';

    // Background + soft aura
    ctx.fillStyle = bgMain;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const glow1 = ctx.createRadialGradient(220, 180, 40, 220, 180, 560);
    glow1.addColorStop(0, `${palette.primary}38`);
    glow1.addColorStop(1, 'transparent');
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const glow2 = ctx.createRadialGradient(880, 1120, 40, 880, 1120, 540);
    glow2.addColorStop(0, `${palette.secondary}33`);
    glow2.addColorStop(1, 'transparent');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Header brand + date
    ctx.fillStyle = palette.primary;
    roundRect(ctx, 84, 84, 56, 56, 18);
    ctx.fill();

    // Brand smile inside badge
    ctx.fillStyle = isDark ? '#072E19' : '#063B1F';
    ctx.beginPath();
    ctx.arc(104, 108, 3.2, 0, Math.PI * 2);
    ctx.arc(120, 108, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isDark ? '#072E19' : '#063B1F';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(112, 114, 10, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();

    ctx.fillStyle = textPrimary;
    ctx.font = '800 38px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText('PodSync', 158, 123);

    ctx.fillStyle = textSecondary;
    ctx.font = '600 28px Inter, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(weekRange, 996, 121);
    ctx.textAlign = 'left';

    // Hero User + Streak Banner
    ctx.fillStyle = cardBg;
    roundRect(ctx, 84, 184, 912, 340, 40);
    ctx.fill();

    ctx.fillStyle = textSecondary;
    ctx.font = '700 26px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(
      partner
        ? `${profile.displayName.toUpperCase()} × ${partner.displayName.toUpperCase()}`
        : `${profile.displayName.toUpperCase()} · SOLO RHYTHM`,
      132,
      250
    );

    ctx.fillStyle = textPrimary;
    ctx.font = '800 96px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(`${profile.currentStreak} Day Streak`, 132, 360);

    ctx.fillStyle = palette.primary;
    ctx.font = '700 32px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `Best ${profile.bestStreak}d  ·  Lv.${profile.level}  ·  ${profile.xp.toLocaleString()} XP`,
      132,
      432
    );

    // Dual Metric Row (Weekly Sync % + Focus Minutes)
    const boxW = 438;
    ctx.fillStyle = cardBg;
    roundRect(ctx, 84, 558, boxW, 224, 36);
    ctx.fill();

    ctx.fillStyle = textSecondary;
    ctx.font = '700 24px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText('7-DAY CONSISTENCY', 128, 622);

    ctx.fillStyle = palette.primary;
    ctx.font = '800 78px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(`${weeklyAvgPercent}%`, 128, 722);

    ctx.fillStyle = cardBg;
    roundRect(ctx, 558, 558, boxW, 224, 36);
    ctx.fill();

    ctx.fillStyle = textSecondary;
    ctx.font = '700 24px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText('WEEKLY DEEP FOCUS', 602, 622);

    ctx.fillStyle = palette.secondary;
    ctx.font = '800 78px Inter, system-ui, -apple-system, sans-serif';
    const focusLabel =
      weeklyFocusMinutes >= 60
        ? `${Math.floor(weeklyFocusMinutes / 60)}h ${weeklyFocusMinutes % 60}m`
        : `${weeklyFocusMinutes}m`;
    ctx.fillText(focusLabel, 602, 722);

    // Today's Top Goals Snapshot Card
    ctx.fillStyle = cardBg;
    roundRect(ctx, 84, 816, 912, 412, 40);
    ctx.fill();

    ctx.fillStyle = textSecondary;
    ctx.font = '700 24px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText("TODAY'S SNAPSHOT", 132, 882);

    ctx.textAlign = 'right';
    ctx.fillStyle = textPrimary;
    ctx.font = '800 28px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(`${todayLog.percent}% synced`, 948, 882);
    ctx.textAlign = 'left';

    const previewHabits = habits.slice(0, 3);
    if (previewHabits.length === 0) {
      ctx.fillStyle = textSecondary;
      ctx.font = '600 30px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText('Building momentum one focus block at a time.', 132, 1020);
    } else {
      previewHabits.forEach((h, i) => {
        const rowY = 936 + i * 92;
        const val = Number(todayLog.entries[h.id] || 0);
        const ratio = Math.max(0, Math.min(1, val / Math.max(0.001, h.target)));

        ctx.fillStyle = textPrimary;
        ctx.font = '700 28px Inter, system-ui, -apple-system, sans-serif';
        ctx.fillText(h.title.slice(0, 26), 132, rowY);

        ctx.textAlign = 'right';
        ctx.fillStyle = textSecondary;
        ctx.font = '600 26px Inter, system-ui, -apple-system, sans-serif';
        ctx.fillText(
          `${formatHabitValue(val, h.unit)} / ${formatHabitValue(h.target, h.unit)}`,
          948,
          rowY
        );
        ctx.textAlign = 'left';

        const barY = rowY + 20;
        const barW = 816;
        ctx.fillStyle = trackBg;
        roundRect(ctx, 132, barY, barW, 18, 9);
        ctx.fill();

        if (ratio > 0) {
          ctx.fillStyle = i % 2 === 0 ? palette.primary : palette.secondary;
          roundRect(ctx, 132, barY, Math.max(18, barW * ratio), 18, 9);
          ctx.fill();
        }
      });
    }

    // Subtle footer caption
    ctx.fillStyle = textSecondary;
    ctx.font = '600 24px Inter, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Consistency measured together · PodSync', canvas.width / 2, 1288);
    ctx.textAlign = 'left';

    setDataUrl(canvas.toDataURL('image/png'));
  }, [
    open,
    cardTheme,
    profile,
    habits,
    todayLog,
    weeklyAvgPercent,
    weeklyFocusMinutes,
    weekRange,
    partner,
    palette,
  ]);

  if (!open) return null;

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `podsync-summary-${todayKey}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleShare = async () => {
    const shareText = `${profile.currentStreak}-day streak on PodSync · ${weeklyAvgPercent}% weekly consistency · ${weeklyFocusMinutes}m deep focus`;
    try {
      if (dataUrl && typeof navigator !== 'undefined' && navigator.share) {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const file = new File([blob], `podsync-summary-${todayKey}.png`, {
          type: 'image/png',
        });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: 'PodSync Weekly Summary',
            text: shareText,
            files: [file],
          });
          return;
        }
        await navigator.share({
          title: 'PodSync Weekly Summary',
          text: shareText,
        });
        return;
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        setCopiedNotice(true);
        window.setTimeout(() => setCopiedNotice(false), 2000);
      }
    } catch {
      // ignore user-cancelled share
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-[32px] sm:rounded-[32px] bg-[#FAFBF9] dark:bg-[#171E1B] border border-white/80 dark:border-slate-800 p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: palette.primary }}
            >
              <Sparkles className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white font-display">
                Shareable Progress Card
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Save or share your streak &amp; weekly rhythm
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share card modal"
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Light / Dark Card Style Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#EEF2EF] dark:bg-slate-900">
          {(['dark', 'light'] as const).map((themeOpt) => (
            <button
              key={themeOpt}
              type="button"
              onClick={() => setCardTheme(themeOpt)}
              className={`h-8 rounded-lg text-xs font-bold capitalize transition-all ${
                cardTheme === themeOpt
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {themeOpt} Card
            </button>
          ))}
        </div>

        {/* High-DPI Rendered Preview */}
        <div className="rounded-2xl overflow-hidden bg-slate-200/50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 flex items-center justify-center">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt="PodSync shareable streak and weekly summary card"
              className="w-full max-h-[380px] object-contain"
            />
          ) : (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">
              Rendering card…
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            className="h-11 rounded-full text-xs font-bold text-white flex items-center justify-center gap-2 shadow-sm hover:opacity-95"
            style={{ backgroundColor: palette.primary }}
          >
            <Download className="w-4 h-4" />
            <span>Download PNG</span>
          </button>
          <button
            type="button"
            onClick={() => void handleShare()}
            className="h-11 rounded-full bg-[#EEF2EF] dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-2 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            {copiedNotice ? (
              <>
                <Check className="w-4 h-4 text-emerald-500" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4" />
                <span>Share</span>
              </>
            )}
          </button>
        </div>

        {onShareToCommunity && (
          <button
            type="button"
            onClick={() => {
              const focusLabel =
                weeklyFocusMinutes >= 60
                  ? `${Math.floor(weeklyFocusMinutes / 60)}h ${weeklyFocusMinutes % 60}m`
                  : `${weeklyFocusMinutes}m`;
              onShareToCommunity(
                `Hit ${profile.currentStreak}d streak on PodSync (${weeklyAvgPercent}% 7-day consistency · ${focusLabel} deep focus this week).`,
                `${profile.currentStreak}d Streak · ${weeklyAvgPercent}% Avg`
              );
              onClose();
            }}
            className="w-full h-10 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center justify-center gap-2 hover:opacity-95 transition-opacity"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Post Win to Community Threads</span>
          </button>
        )}
      </div>
    </div>
  );
};
