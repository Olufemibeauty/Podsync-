import {
  BrainDumpItem,
  DailyLog,
  HabitGoal,
  HabitIcon,
  HabitVizType,
  VALIDATION_LIMITS,
} from '../types/habit';

export interface SmartGoalTemplate {
  id: string;
  label: string;
  subtitle: string;
  title: string;
  icon: HabitIcon;
  vizType: HabitVizType;
  unit: string;
  target: number;
  step: number;
  durationDays: number;
  dailyDeadlineTime: string;
  isImportant: boolean;
  category: string;
  subtasks: string[];
}

export const SMART_GOAL_TEMPLATES: SmartGoalTemplate[] = [
  {
    id: 'ship-sprint',
    label: '10-Day Ship Sprint',
    subtitle: '60m deep work · Priority lock',
    title: 'Ship Core Milestone',
    icon: 'zap',
    vizType: 'bars',
    unit: 'min',
    target: 60,
    step: 15,
    durationDays: 10,
    dailyDeadlineTime: '18:00',
    isImportant: true,
    category: 'Work',
    subtasks: ['Define top deliverable', '45m uninterrupted build', 'Commit & log summary'],
  },
  {
    id: 'study-block',
    label: 'Study & Skill Block',
    subtitle: '45m focused study · 14-day timer',
    title: 'Focused Study Session',
    icon: 'book',
    vizType: 'segments',
    unit: 'min',
    target: 45,
    step: 15,
    durationDays: 14,
    dailyDeadlineTime: '20:00',
    isImportant: true,
    category: 'Learning',
    subtasks: ['Review flashcards', 'Active practice problems', 'Write 3-line takeaway'],
  },
  {
    id: 'read-pages',
    label: 'Daily Reading',
    subtitle: '20 pages · 30-day timer',
    title: 'Read Non-Fiction',
    icon: 'sun',
    vizType: 'dots',
    unit: 'pages',
    target: 20,
    step: 5,
    durationDays: 30,
    dailyDeadlineTime: '21:30',
    isImportant: false,
    category: 'Learning',
    subtasks: ['Phone in other room', 'Highlight 2 key ideas'],
  },
  {
    id: 'zero-scroll',
    label: 'Zero-Scroll Morning',
    subtitle: 'Done / Not Done · Priority lock',
    title: 'No Social Before Noon',
    icon: 'shield',
    vizType: 'dots',
    unit: 'done',
    target: 1,
    step: 1,
    durationDays: 10,
    dailyDeadlineTime: '12:00',
    isImportant: true,
    category: 'Mindfulness',
    subtasks: ['Leave phone outside bedroom', 'Start top task within 15m'],
  },
];

export const PARTNER_REACTION_PULSES = [
  'In the zone right now!',
  'Crushed my top task!',
  'Starting 25m sprint — join me!',
  'Struggling a bit — send backup!',
] as const;

export function decodeBrainDumpItems(raw: string[] | undefined): BrainDumpItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry, idx): BrainDumpItem | null => {
      if (typeof entry !== 'string' || !entry.trim()) return null;
      const parts = entry.split('|');
      if (parts.length >= 3 && (parts[0] === '0' || parts[0] === '1')) {
        return {
          id: parts[1] || `bd_${idx}`,
          done: parts[0] === '1',
          text: parts.slice(2).join('|').trim(),
        };
      }
      return {
        id: `bd_${idx}`,
        done: false,
        text: entry.trim(),
      };
    })
    .filter((item): item is BrainDumpItem => Boolean(item && item.text))
    .slice(0, VALIDATION_LIMITS.MAX_BRAIN_DUMP_ITEMS);
}

export function encodeBrainDumpItems(items: BrainDumpItem[]): string[] {
  return items
    .slice(0, VALIDATION_LIMITS.MAX_BRAIN_DUMP_ITEMS)
    .map((item) => {
      const cleanId = item.id.replace(/\|/g, '').slice(0, 24) || 'bd';
      const prefix = `${item.done ? '1' : '0'}|${cleanId}|`;
      const maxText = Math.max(1, VALIDATION_LIMITS.MAX_BRAIN_DUMP_ENTRY_LENGTH - prefix.length);
      const cleanText = item.text.replace(/\s+/g, ' ').trim().slice(0, maxText);
      if (!cleanText) return '';
      return `${prefix}${cleanText}`;
    })
    .filter(Boolean);
}

export interface BossCheckpoint {
  label: string;
  day: number;
  reached: boolean;
}

export function getGoalBossCheckpoints(dayNumber: number, totalDays: number): BossCheckpoint[] {
  const safeTotal = Math.max(3, totalDays);
  const cp1 = Math.max(1, Math.round(safeTotal * 0.3));
  const cp2 = Math.max(cp1 + 1, Math.round(safeTotal * 0.7));
  const cp3 = safeTotal;
  return [
    { label: `Day ${cp1} Spark`, day: cp1, reached: dayNumber >= cp1 },
    { label: `Day ${cp2} Push`, day: cp2, reached: dayNumber >= cp2 },
    { label: `Day ${cp3} Boss`, day: cp3, reached: dayNumber >= cp3 },
  ];
}

export interface PeakEnergyBand {
  id: 'morning' | 'midday' | 'afternoon' | 'evening';
  label: string;
  windowText: string;
  count: number;
  ratio: number;
}

export function computePeakEnergyProfile(logsByDate: Record<string, DailyLog>): {
  bands: PeakEnergyBand[];
  peakBand: PeakEnergyBand | null;
  totalCheckIns: number;
} {
  const counts = {
    morning: 0, // 05-11
    midday: 0, // 12-15
    afternoon: 0, // 16-19
    evening: 0, // 20-04
  };

  Object.values(logsByDate).forEach((log) => {
    const hours = Array.isArray(log.activityHours) ? log.activityHours : [];
    for (const h of hours) {
      if (typeof h !== 'number' || !Number.isFinite(h)) continue;
      if (h >= 5 && h <= 11) counts.morning += 1;
      else if (h >= 12 && h <= 15) counts.midday += 1;
      else if (h >= 16 && h <= 19) counts.afternoon += 1;
      else counts.evening += 1;
    }
  });

  const maxCount = Math.max(1, counts.morning, counts.midday, counts.afternoon, counts.evening);
  const totalCheckIns = counts.morning + counts.midday + counts.afternoon + counts.evening;

  const bands: PeakEnergyBand[] = [
    {
      id: 'morning',
      label: 'Morning',
      windowText: '5 AM – 12 PM',
      count: counts.morning,
      ratio: counts.morning / maxCount,
    },
    {
      id: 'midday',
      label: 'Midday',
      windowText: '12 PM – 4 PM',
      count: counts.midday,
      ratio: counts.midday / maxCount,
    },
    {
      id: 'afternoon',
      label: 'Afternoon',
      windowText: '4 PM – 8 PM',
      count: counts.afternoon,
      ratio: counts.afternoon / maxCount,
    },
    {
      id: 'evening',
      label: 'Evening',
      windowText: '8 PM – Late',
      count: counts.evening,
      ratio: counts.evening / maxCount,
    },
  ];

  const peakBand =
    totalCheckIns > 0
      ? bands.reduce((best, cur) => (cur.count > best.count ? cur : best), bands[0])
      : null;

  return { bands, peakBand, totalCheckIns };
}
