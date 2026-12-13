import { DistractionApp, VALIDATION_LIMITS } from '../types/habit';

export const PRESET_DISTRACTIONS: DistractionApp[] = [
  {
    id: 'facebook',
    name: 'Facebook',
    category: 'Social Media',
    url: 'https://www.facebook.com',
    accent: '#1877F2',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    category: 'Social Media',
    url: 'https://www.instagram.com',
    accent: '#E1306C',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    category: 'Short Video',
    url: 'https://www.tiktok.com',
    accent: '#111827',
  },
  {
    id: 'x',
    name: 'X (Twitter)',
    category: 'Social Media',
    url: 'https://x.com',
    accent: '#0F172A',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    category: 'Video',
    url: 'https://www.youtube.com',
    accent: '#EF4444',
  },
  {
    id: 'reddit',
    name: 'Reddit',
    category: 'Forum',
    url: 'https://www.reddit.com',
    accent: '#FF4500',
  },
  {
    id: 'netflix',
    name: 'Netflix',
    category: 'Streaming',
    url: 'https://www.netflix.com',
    accent: '#E50914',
  },
  {
    id: 'twitch',
    name: 'Twitch',
    category: 'Streaming',
    url: 'https://www.twitch.tv',
    accent: '#9146FF',
  },
];

export const DEFAULT_LOCKED_DISTRACTIONS = ['facebook', 'instagram', 'tiktok'];

const CUSTOM_PREFIX = 'custom|';

export function serializeCustomDistraction(name: string, rawUrl: string): string | null {
  const cleanName = name.replace(/\|/g, ' ').trim().slice(0, 28);
  if (!cleanName) return null;

  let normalizedUrl = rawUrl.trim();
  if (!normalizedUrl) return null;
  if (!/^https?:\/\//i.test(normalizedUrl)) {
    normalizedUrl = `https://${normalizedUrl}`;
  }

  try {
    const parsed = new URL(normalizedUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const encoded = `${CUSTOM_PREFIX}${cleanName}|${parsed.origin}${parsed.pathname === '/' ? '' : parsed.pathname}`;
    return encoded.slice(0, 120);
  } catch {
    return null;
  }
}

export function resolveDistractionApps(lockedEntries: string[]): {
  presetsWithState: Array<DistractionApp & { locked: boolean }>;
  customApps: Array<DistractionApp & { locked: boolean }>;
  activeLockedApps: DistractionApp[];
} {
  const lockedSet = new Set(lockedEntries);
  const presetsWithState = PRESET_DISTRACTIONS.map((app) => ({
    ...app,
    locked: lockedSet.has(app.id),
  }));

  const customApps: Array<DistractionApp & { locked: boolean }> = [];
  for (const entry of lockedEntries) {
    if (entry.startsWith(CUSTOM_PREFIX)) {
      const rest = entry.slice(CUSTOM_PREFIX.length);
      const sepIdx = rest.indexOf('|');
      if (sepIdx > 0) {
        const name = rest.slice(0, sepIdx).trim();
        const url = rest.slice(sepIdx + 1).trim();
        if (name && /^https?:\/\//i.test(url)) {
          customApps.push({
            id: entry,
            name,
            category: 'Custom Site',
            url,
            accent: '#475569',
            isCustom: true,
            locked: true,
          });
        }
      }
    }
  }

  const activeLockedApps = [
    ...presetsWithState.filter((a) => a.locked),
    ...customApps,
  ].slice(0, VALIDATION_LIMITS.MAX_LOCKED_DISTRACTIONS);

  return { presetsWithState, customApps, activeLockedApps };
}

function parseTimeToMins(hhmm: string): number {
  const [h, m] = (hhmm || '09:00').split(':').map(Number);
  return ((Number.isFinite(h) ? h : 9) * 60) + (Number.isFinite(m) ? m : 0);
}

export function isWithinLockSchedule(
  nowMs: number,
  enabled: boolean,
  startHHMM: string,
  endHHMM: string
): boolean {
  if (!enabled) return false;
  const startMins = parseTimeToMins(startHHMM);
  const endMins = parseTimeToMins(endHHMM);
  if (startMins === endMins) return false;

  const d = new Date(nowMs);
  const nowMins = d.getHours() * 60 + d.getMinutes();

  if (startMins < endMins) {
    return nowMins >= startMins && nowMins < endMins;
  }
  return nowMins >= startMins || nowMins < endMins;
}

const KNOWN_SUBDOMAINS: Record<string, string[]> = {
  'facebook.com': ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'web.facebook.com', 'l.facebook.com', 'fb.com'],
  'instagram.com': ['instagram.com', 'www.instagram.com', 'l.instagram.com'],
  'tiktok.com': ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com'],
  'x.com': ['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com'],
  'youtube.com': ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'],
  'reddit.com': ['reddit.com', 'www.reddit.com', 'old.reddit.com', 'new.reddit.com'],
  'netflix.com': ['netflix.com', 'www.netflix.com'],
  'twitch.tv': ['twitch.tv', 'www.twitch.tv', 'm.twitch.tv'],
};

export function extractBaseHostname(rawUrl: string): string | null {
  try {
    const parsed = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
    return parsed.hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return null;
  }
}

export function extractDomainVariants(apps: DistractionApp[]): string[] {
  const seen = new Set<string>();
  for (const app of apps) {
    const host = extractBaseHostname(app.url);
    if (!host) continue;
    const known = KNOWN_SUBDOMAINS[host];
    if (known) {
      known.forEach((d) => seen.add(d));
    } else {
      seen.add(host);
      if (!host.startsWith('www.')) {
        seen.add(`www.${host}`);
      }
    }
  }
  return Array.from(seen);
}

export function generateHostsBlocklist(apps: DistractionApp[]): string {
  const domains = extractDomainVariants(apps);
  const header = [
    '# PodSync Focus Shield — System Hosts Blocklist',
    `# Generated ${new Date().toISOString().slice(0, 10)} · ${apps.length} blocked app(s)`,
    '# Append these lines to /etc/hosts (macOS/Linux) or C:\\Windows\\System32\\drivers\\etc\\hosts (Windows)',
    '',
  ];
  const entries = domains.map((d) => `0.0.0.0 ${d}`);
  return [...header, ...entries, ''].join('\n');
}

export function generateFilterRules(apps: DistractionApp[]): string {
  const hosts = Array.from(
    new Set(
      apps
        .map((a) => extractBaseHostname(a.url))
        .filter((h): h is string => Boolean(h))
    )
  );
  const lines = [
    '! Title: PodSync Focus Shield Distraction Blocklist',
    `! Apps: ${apps.map((a) => a.name).join(', ') || 'None'}`,
    '! Paste into uBlock Origin ("My filters") or AdGuard DNS/App',
    '',
  ];
  for (const host of hosts) {
    lines.push(`||${host}^$document`);
    if (host === 'x.com') {
      lines.push('||twitter.com^$document');
    }
    if (host === 'facebook.com') {
      lines.push('||fb.com^$document');
    }
  }
  return lines.join('\n');
}

export function generateUserscriptBlocker(
  apps: DistractionApp[],
  appOrigin: string
): string {
  const baseHosts = Array.from(
    new Set(
      apps
        .map((a) => extractBaseHostname(a.url))
        .filter((h): h is string => Boolean(h))
    )
  );
  if (baseHosts.includes('x.com') && !baseHosts.includes('twitter.com')) {
    baseHosts.push('twitter.com');
  }
  if (baseHosts.includes('facebook.com') && !baseHosts.includes('fb.com')) {
    baseHosts.push('fb.com');
  }

  const matchLines = baseHosts.map((h) => `// @match        *://*.${h}/*\n// @match        *://${h}/*`).join('\n');
  const safeOrigin = /^https?:\/\//i.test(appOrigin) ? appOrigin : 'https://podsync.app';

  return `// ==UserScript==
// @name         PodSync Focus Shield — Social Media Blocker
// @namespace    podsync-focus-shield
// @version      1.0
// @description  Blocks distracting feeds (Facebook, Instagram, TikTok, etc.) and redirects attention back to your PodSync priority goals.
${matchLines}
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  'use strict';
  const PASS_KEY = 'podsync_temp_pass_until';
  try {
    const passUntil = Number(sessionStorage.getItem(PASS_KEY) || 0);
    if (passUntil > Date.now()) return;
  } catch (e) {}

  try {
    window.stop();
  } catch (e) {}

  const host = window.location.hostname.replace(/^www\\./, '');
  const renderGate = () => {
    const root = document.documentElement;
    if (!root) return;
    root.innerHTML = '';
    const body = document.createElement('body');
    body.style.cssText =
      'margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0E1311;color:#F8FAFC;font-family:Inter,system-ui,-apple-system,sans-serif;padding:24px;box-sizing:border-box;';

    const card = document.createElement('div');
    card.style.cssText =
      'max-width:440px;width:100%;background:#171E1B;border:1px solid #26322D;border-radius:28px;padding:32px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,0.45);';

    const badge = document.createElement('div');
    badge.textContent = 'PODSYNC FOCUS SHIELD';
    badge.style.cssText =
      'display:inline-block;padding:6px 12px;border-radius:999px;background:rgba(25,196,99,0.14);color:#19C463;font-size:11px;font-weight:800;letter-spacing:0.12em;';

    const title = document.createElement('h1');
    title.textContent = host + ' is Blocked';
    title.style.cssText = 'margin:18px 0 10px;font-size:26px;font-weight:800;line-height:1.2;';

    const desc = document.createElement('p');
    desc.textContent =
      'You blocked this site in PodSync to stay focused on what actually matters today. Protect your streak and finish your priority tasks first.';
    desc.style.cssText = 'margin:0 0 24px;font-size:14px;line-height:1.6;color:#94A3B8;';

    const backBtn = document.createElement('a');
    backBtn.href = ${JSON.stringify(safeOrigin)};
    backBtn.textContent = 'Return to PodSync Goals';
    backBtn.style.cssText =
      'display:block;width:100%;padding:14px 18px;border-radius:999px;background:#19C463;color:#FFFFFF;font-size:14px;font-weight:700;text-decoration:none;box-sizing:border-box;';

    card.appendChild(badge);
    card.appendChild(title);
    card.appendChild(desc);
    card.appendChild(backBtn);
    body.appendChild(card);
    root.appendChild(body);
  };

  if (document.documentElement) {
    renderGate();
  } else {
    window.addEventListener('DOMContentLoaded', renderGate, { once: true });
  }
})();
`;
}

