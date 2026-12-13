import React, { useEffect, useState } from 'react';
import { Check, Loader2, LogIn, QrCode, Share2, Users, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { User } from 'firebase/auth';
import { PodInfo, PodInvitePreview, RingPalette } from '../types/habit';

export type PairingModalStep = 'choose' | 'code' | 'enter' | 'confirm';

interface PodPairingModalProps {
  open: boolean;
  initialStep: PairingModalStep;
  initialPreview?: PodInvitePreview | null;
  initialCode?: string;
  user: User | null;
  pod: PodInfo | null;
  palette: RingPalette;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onCreatePod: (podName?: string) => Promise<{ ok: boolean; inviteCode?: string; error?: string }>;
  onLookupInvite: (
    code: string
  ) => Promise<{ ok: boolean; invite?: PodInvitePreview; error?: string }>;
  onJoinPod: (code: string) => Promise<{ ok: boolean; error?: string }>;
}

export const PodPairingModal: React.FC<PodPairingModalProps> = ({
  open,
  initialStep,
  initialPreview = null,
  initialCode = '',
  user,
  pod,
  palette,
  onClose,
  onSignIn,
  onCreatePod,
  onLookupInvite,
  onJoinPod,
}) => {
  const [step, setStep] = useState<PairingModalStep>(initialStep);
  const [inviteInput, setInviteInput] = useState(initialCode);
  const [preview, setPreview] = useState<PodInvitePreview | null>(initialPreview);
  const [activeCode, setActiveCode] = useState<string>(pod?.inviteCode || '');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep(initialStep);
    setPreview(initialPreview);
    setInviteInput(initialCode);
    setActiveCode(pod?.inviteCode || '');
    setErrorMsg(null);
    setCopied(false);
    setBusy(false);
  }, [open, initialStep, initialPreview, initialCode, pod?.inviteCode]);

  if (!open) return null;

  const codeToDisplay = activeCode || pod?.inviteCode || '';

  const handleGenerateCode = async () => {
    setErrorMsg(null);
    if (!user) {
      setBusy(true);
      await onSignIn();
      setBusy(false);
      return;
    }
    setBusy(true);
    const res = await onCreatePod();
    setBusy(false);
    if (res.ok && res.inviteCode) {
      setActiveCode(res.inviteCode);
      setStep('code');
    } else if (res.error) {
      setErrorMsg(res.error);
    }
  };

  const handleCopyCode = async () => {
    if (!codeToDisplay) return;
    try {
      await navigator.clipboard?.writeText(codeToDisplay);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleShareCode = async () => {
    if (!codeToDisplay) return;
    const shareUrl = `${window.location.origin}/?join=${encodeURIComponent(codeToDisplay)}`;
    const shareText = `Join my PodSync accountability pod with code ${codeToDisplay}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join my Pod on PodSync',
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // User canceled or unsupported; fall back to copy
      }
    }
    try {
      await navigator.clipboard?.writeText(`${shareText}\n${shareUrl}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleLookupAndContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleaned = inviteInput.trim().toUpperCase();
    if (!cleaned) {
      setErrorMsg('Enter the 6-character code from your partner.');
      return;
    }
    if (!user) {
      setErrorMsg('Sign in with Google first so we can look up and pair your pod.');
      return;
    }
    setBusy(true);
    const res = await onLookupInvite(cleaned);
    setBusy(false);
    if (res.ok && res.invite) {
      setPreview(res.invite);
      setStep('confirm');
    } else {
      setErrorMsg(res.error || 'Could not find a pod with that code.');
    }
  };

  const handleConfirmJoin = async () => {
    setErrorMsg(null);
    const code = preview?.inviteCode || inviteInput.trim().toUpperCase();
    if (!code) return;
    if (!user) {
      setBusy(true);
      await onSignIn();
      setBusy(false);
      return;
    }
    setBusy(true);
    const res = await onJoinPod(code);
    setBusy(false);
    if (res.ok) {
      onClose();
    } else {
      setErrorMsg(res.error || 'Failed to join pod.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/35 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pod Pairing"
    >
      <div
        className={`w-full max-w-sm bg-[#FAFBF9] dark:bg-[#171E1B] shadow-2xl border border-white/70 dark:border-slate-800 ${
          step === 'confirm'
            ? 'rounded-[34px] px-6 pt-7 pb-6 text-center'
            : 'rounded-[30px] p-6'
        }`}
      >
        {/* STEP: CHOOSE (Create vs Enter Code) */}
        {step === 'choose' && (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-full"
                  style={{ backgroundColor: palette.softPrimary, color: palette.primary }}
                >
                  <Users className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white font-display">
                    Pair up with a partner
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Track habits live across devices.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!user && (
              <div className="rounded-2xl bg-[#E9EEEC] dark:bg-slate-900 p-3.5 space-y-2.5">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Sign in with Google to generate your live pod code or join a partner&apos;s pod.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onSignIn}
                  className="w-full h-10 rounded-full text-xs font-bold text-white inline-flex items-center justify-center gap-2"
                  style={{ backgroundColor: palette.primary }}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign in with Google</span>
                </button>
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (pod?.inviteCode) {
                    setActiveCode(pod.inviteCode);
                    setStep('code');
                  } else {
                    void handleGenerateCode();
                  }
                }}
                className="w-full h-12 rounded-full text-sm font-bold text-white inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-95 disabled:opacity-60"
                style={{ backgroundColor: palette.primary }}
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <span>{pod?.inviteCode ? 'View My Pod Code' : 'Get a Pod Code to Share'}</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setStep('enter');
                }}
                className="w-full h-12 rounded-full bg-[#E9EEEC] dark:bg-slate-800 text-sm font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
              >
                Enter Invite Code
              </button>
            </div>

            {errorMsg && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400 text-center">
                {errorMsg}
              </p>
            )}
          </div>
        )}

        {/* STEP: YOUR POD CODE + SCANNABLE QR CODE */}
        {step === 'code' && (
          <div className="relative text-center space-y-4">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute -top-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>

            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white font-display pt-1">
              Your Pod Code
            </h2>

            {/* Scannable QR Code */}
            <div className="flex flex-col items-center">
              <div className="rounded-2xl bg-white p-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-200/60">
                <QRCodeSVG
                  value={`${window.location.origin}/?join=${encodeURIComponent(codeToDisplay)}`}
                  size={148}
                  level="M"
                  fgColor="#161B18"
                  bgColor="#FFFFFF"
                />
              </div>
              <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                <QrCode className="w-3 h-3" />
                <span>Scan with partner&apos;s camera to join</span>
              </span>
            </div>

            <button
              type="button"
              onClick={handleCopyCode}
              className="w-full rounded-2xl bg-[#EEF2EF] dark:bg-slate-900 py-3.5 px-5 transition-colors hover:bg-[#E4EBE7] dark:hover:bg-slate-800"
            >
              <div className="text-2xl font-extrabold tracking-[0.24em] text-slate-900 dark:text-white font-display pl-[0.24em]">
                {codeToDisplay}
              </div>
            </button>

            <div className="text-[11px] font-medium text-slate-400 -mt-2">
              {copied ? (
                <span
                  className="inline-flex items-center gap-1 font-semibold"
                  style={{ color: palette.primary }}
                >
                  <Check className="w-3 h-3" />
                  <span>Copied to clipboard</span>
                </span>
              ) : (
                <span>Tap code to copy</span>
              )}
            </div>

            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 px-2">
              Scan the QR code or share this code.
              <br />
              Your partner will pair up in seconds.
            </p>

            <div className="pt-1 space-y-2">
              <button
                type="button"
                onClick={handleShareCode}
                className="w-full h-12 rounded-full text-sm font-bold text-white inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 transition-opacity"
                style={{ backgroundColor: palette.primary }}
              >
                <Share2 className="w-4 h-4" />
                <span>Share Code</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-full h-9 text-xs font-bold hover:opacity-80"
                style={{ color: palette.primary }}
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* STEP: ENTER INVITE CODE (Screenshot 2: Cancel | Join) */}
        {step === 'enter' && (
          <form onSubmit={handleLookupAndContinue} className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white font-display">
                Enter invite code
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Ask your partner for their 6-character code.
              </p>
            </div>

            {!user && (
              <button
                type="button"
                onClick={onSignIn}
                className="w-full h-10 rounded-xl bg-[#E9EEEC] dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-white inline-flex items-center justify-center gap-2"
              >
                <LogIn className="w-3.5 h-3.5" style={{ color: palette.primary }} />
                <span>Sign in with Google first</span>
              </button>
            )}

            <input
              type="text"
              value={inviteInput}
              onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
              placeholder="ZAU8PP"
              maxLength={16}
              autoFocus
              className="w-full h-12 rounded-2xl bg-[#EAEFEC] dark:bg-slate-900 px-4 text-base font-bold tracking-[0.14em] text-slate-900 dark:text-white placeholder:text-slate-400 placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-emerald-500 font-display"
            />

            {errorMsg && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {errorMsg}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="h-11 rounded-full bg-[#ECEFED] dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !inviteInput.trim()}
                className="h-11 rounded-full bg-[#ECEFED] dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white hover:bg-emerald-500 hover:text-white transition-colors disabled:opacity-50 inline-flex items-center justify-center"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Join'}
              </button>
            </div>
          </form>
        )}

        {/* STEP: PARTNER INVITED YOU! (Screenshot 3: "Joe invited you!" + Green Spinner CTA + Not Now) */}
        {step === 'confirm' && (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white font-display">
                {preview?.ownerName || 'Your partner'} invited you!
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Join their pod and start tracking goals together.
              </p>
            </div>

            {errorMsg && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {errorMsg}
              </p>
            )}

            <div className="space-y-2.5">
              {!user ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onSignIn}
                  className="w-full h-12 rounded-full text-sm font-bold text-white inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95"
                  style={{ backgroundColor: palette.primary }}
                >
                  {busy ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <LogIn className="w-4 h-4" />
                      <span>Sign in &amp; Join Pod</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleConfirmJoin}
                  className="w-full h-12 rounded-full text-sm font-bold text-white inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 disabled:opacity-85 transition-opacity"
                  style={{ backgroundColor: palette.primary }}
                >
                  {busy ? (
                    <Loader2 className="w-5 h-5 animate-spin text-white" />
                  ) : (
                    <span>Join Pod</span>
                  )}
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="w-full h-9 text-xs font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
              >
                Not Now
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
