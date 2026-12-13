import React, { useState } from 'react';
import { Smartphone, Download, Copy, Check, ExternalLink, ShieldCheck, Code, Layers, X } from 'lucide-react';
import { RingPalette } from '../types/habit';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface AndroidEmbedModalProps {
  open: boolean;
  palette: RingPalette;
  onClose: () => void;
}

export const AndroidEmbedModal: React.FC<AndroidEmbedModalProps> = ({
  open,
  palette,
  onClose,
}) => {
  const { isInstallable, install, isInstalled } = usePWAInstall();
  const [activeTab, setActiveTab] = useState<'embed' | 'widget' | 'twa' | 'links'>('embed');
  const [copiedLink, setCopiedLink] = useState(false);

  if (!open) return null;

  const currentUrl = window.location.origin;
  const assetLinksSnippet = `[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.podsync.habit",
    "sha256_cert_fingerprints": [
      "FA:C6:17:45:DC:09:03:76:FB:82:B4:28:72:83:10:FA:23:59:07:12:D8:54:C4:A1:64:66:13:BE:50:68:C3:E8"
    ]
  }
}]`;

  const handleCopyAssetLinks = () => {
    navigator.clipboard?.writeText(assetLinksSnippet);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
      <div
        className="w-full max-w-2xl rounded-[32px] bg-[#FAFBF9] dark:bg-[#171E1B] p-6 shadow-2xl border border-white/80 dark:border-slate-800 space-y-6 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-xs"
              style={{ backgroundColor: palette.primary }}
            >
              <Smartphone className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white font-display">
                Android &amp; TWA Embedding Studio
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Package PodSync as a native Android app, Home Screen Widget &amp; TWA
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Android Studio"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200/60 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-2xl bg-slate-200/60 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setActiveTab('embed')}
            className={`h-9 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'embed'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Android Install
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('widget')}
            className={`h-9 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'widget'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Home Widget
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('twa')}
            className={`h-9 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'twa'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            TWA Package
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('links')}
            className={`h-9 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'links'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Asset Links
          </button>
        </div>

        {/* Tab 1: Android Install (PWA) */}
        {activeTab === 'embed' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white dark:bg-slate-900 p-5 border border-slate-200/60 dark:border-slate-800 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white font-display">
                Install PodSync Directly on Android (Chrome / Edge / Firefox)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                PodSync is fully optimized as a Progressive Web App (PWA) for Android devices. It runs offline, supports background sync, pushes local deadline reminders, and adds an icon directly to your Android App Drawer.
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                {isInstallable ? (
                  <button
                    type="button"
                    onClick={install}
                    className="h-11 px-6 rounded-2xl text-xs font-bold text-white shadow-sm inline-flex items-center gap-2"
                    style={{ backgroundColor: palette.primary }}
                  >
                    <Download className="w-4 h-4" />
                    <span>Install on Android Device</span>
                  </button>
                ) : isInstalled ? (
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-600">
                    <Check className="w-4 h-4" />
                    <span>PodSync is already installed on this device!</span>
                  </div>
                ) : (
                  <div className="text-xs text-slate-500">
                    To install: Open Chrome menu (3 dots) in the top right and tap <strong>"Add to Home screen"</strong> or <strong>"Install app"</strong>.
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-[#EEF2EF] dark:bg-slate-900/60 p-4 space-y-1.5">
                <div className="text-xs font-bold text-slate-900 dark:text-white">Android Manifest</div>
                <div className="text-[11px] text-slate-500">Configured with standalone display, maskable icons &amp; theme color.</div>
              </div>
              <div className="rounded-2xl bg-[#EEF2EF] dark:bg-slate-900/60 p-4 space-y-1.5">
                <div className="text-xs font-bold text-slate-900 dark:text-white">Service Worker</div>
                <div className="text-[11px] text-slate-500">Caches all static assets for instant offline loading anywhere.</div>
              </div>
              <div className="rounded-2xl bg-[#EEF2EF] dark:bg-slate-900/60 p-4 space-y-1.5">
                <div className="text-xs font-bold text-slate-900 dark:text-white">Android Notifications</div>
                <div className="text-[11px] text-slate-500">Native push &amp; local reminders for daily streak protection.</div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Home Widget Simulation */}
        {activeTab === 'widget' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white dark:bg-slate-900 p-5 border border-slate-200/60 dark:border-slate-800 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white font-display">
                Android 4x2 Home Screen Widget Preview
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                You can add PodSync's interactive habit rings widget to your Android Home Screen after installing the app. Here is how your live widget appears:
              </p>

              {/* Mock Android Home Screen Widget */}
              <div className="mt-3 rounded-2xl bg-slate-900 p-4 text-white shadow-lg space-y-3 max-w-sm mx-auto border border-slate-800">
                <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                  <span>PODSYNC WIDGET</span>
                  <span className="text-[10px] text-emerald-400">● Live Sync</span>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-lg font-extrabold font-num">7 Day Streak 🔥</div>
                    <div className="text-[11px] text-slate-400">3 of 3 habit rings closed</div>
                  </div>
                  <div
                    className="h-10 w-10 rounded-full flex items-center justify-center font-bold text-xs shadow-sm"
                    style={{ backgroundColor: palette.primary }}
                  >
                    100%
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-300">Morning Meditation</span>
                  <span className="h-5 px-2 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">Done</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: TWA Package Guide */}
        {activeTab === 'twa' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white dark:bg-slate-900 p-5 border border-slate-200/60 dark:border-slate-800 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white font-display">
                Wrapping PodSync into a Native Android App (Trusted Web Activity)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                To publish PodSync on the Google Play Store as a native Android app without browser URL bars, use Google's official Bubblewrap CLI:
              </p>
              <div className="rounded-xl bg-slate-900 p-3 text-slate-200 text-xs font-mono overflow-x-auto space-y-1">
                <div>npm install -g @bubblewrap/cli</div>
                <div>bubblewrap init --manifest={currentUrl}/manifest.webmanifest</div>
                <div>bubblewrap build</div>
              </div>
              <p className="text-xs text-slate-500">
                This generates a signed <code className="font-mono text-emerald-500">app-release.apk</code> / <code className="font-mono text-emerald-500">app-release.aab</code> ready for the Google Play Console.
              </p>
            </div>
          </div>
        )}

        {/* Tab 4: Asset Links */}
        {activeTab === 'links' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white dark:bg-slate-900 p-5 border border-slate-200/60 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white font-display">
                  Digital Asset Links (<code className="font-mono text-xs">assetlinks.json</code>)
                </h3>
                <button
                  type="button"
                  onClick={handleCopyAssetLinks}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copied' : 'Copy JSON'}</span>
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Place this file at <code className="font-mono text-emerald-500">/.well-known/assetlinks.json</code> on your web server so your Android TWA verifies domain ownership and hides the browser address bar.
              </p>
              <pre className="rounded-xl bg-slate-900 p-3 text-[11px] text-slate-300 font-mono overflow-x-auto max-h-40">
                {assetLinksSnippet}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
