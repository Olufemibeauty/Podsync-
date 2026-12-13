export interface MotivationalCard {
  id: string;
  quote: string;
  author: string;
  category: 'focus' | 'deadline' | 'execution' | 'discipline';
  actionPrompt: string;
}

export const MOTIVATIONAL_CARDS: MotivationalCard[] = [
  {
    id: 'mc-1',
    quote: 'Focus is saying no to the hundred other distractions competing for your day.',
    author: 'Steve Jobs',
    category: 'focus',
    actionPrompt: 'Choose your single most meaningful task and give it 25 uninterrupted minutes.',
  },
  {
    id: 'mc-2',
    quote: 'A goal with a deadline is a commitment. Every day on the timer counts.',
    author: 'Napoleon Hill',
    category: 'deadline',
    actionPrompt: 'Check today’s countdown and complete one sprint block right now.',
  },
  {
    id: 'mc-3',
    quote: 'Amateurs sit and wait for inspiration, the rest of us just get up and go to work.',
    author: 'Stephen King',
    category: 'execution',
    actionPrompt: 'Log your first unit of progress within the next 15 minutes.',
  },
  {
    id: 'mc-4',
    quote: 'Discipline is choosing between what you want now and what you want most.',
    author: 'Abraham Lincoln',
    category: 'discipline',
    actionPrompt: 'Start with a small measurable step now instead of waiting for ideal energy.',
  },
  {
    id: 'mc-5',
    quote: 'You do not rise to the level of your goals. You fall to the level of your systems.',
    author: 'James Clear',
    category: 'execution',
    actionPrompt: 'Honor today’s daily deadline so tomorrow starts with momentum.',
  },
  {
    id: 'mc-6',
    quote: 'How we spend our days is, of course, how we spend our lives.',
    author: 'Annie Dillard',
    category: 'focus',
    actionPrompt: 'Protect your deep focus hours first, then unwind guilt-free.',
  },
  {
    id: 'mc-7',
    quote: 'Small daily deadlines completed consistently outperform occasional bursts of effort.',
    author: 'Cal Newport',
    category: 'deadline',
    actionPrompt: 'Stay ahead of your daily cutoff time today.',
  },
  {
    id: 'mc-8',
    quote: 'Action is the foundational key to all success.',
    author: 'Pablo Picasso',
    category: 'execution',
    actionPrompt: 'Pick one open subtask and finish it before checking messages.',
  },
  {
    id: 'mc-9',
    quote: 'Concentrate all your thoughts upon the work in hand. The sun’s rays do not burn until brought to a focus.',
    author: 'Alexander Graham Bell',
    category: 'focus',
    actionPrompt: 'Close extra browser tabs and keep only one workspace open.',
  },
  {
    id: 'mc-10',
    quote: 'It is not enough to be busy; so are the ants. The question is: what are we busy about?',
    author: 'Henry David Thoreau',
    category: 'focus',
    actionPrompt: 'Focus on your highest-priority goal first so busywork stays out of the driver’s seat.',
  },
  {
    id: 'mc-11',
    quote: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.',
    author: 'Will Durant',
    category: 'discipline',
    actionPrompt: 'Keep your streak alive today by logging at least one meaningful step forward.',
  },
  {
    id: 'mc-12',
    quote: 'Plans are nothing; planning is everything. Execution turns intentions into results.',
    author: 'Dwight D. Eisenhower',
    category: 'execution',
    actionPrompt: 'Move one item from your Brain Dump into an actionable goal.',
  },
  {
    id: 'mc-13',
    quote: 'Lost time is never found again.',
    author: 'Benjamin Franklin',
    category: 'deadline',
    actionPrompt: 'Run one 25-minute Focus Studio timer on your top priority.',
  },
  {
    id: 'mc-14',
    quote: 'Do the hard jobs first. The easy jobs will take care of themselves.',
    author: 'Dale Carnegie',
    category: 'discipline',
    actionPrompt: 'Tackle your highest-impact goal while your attention is fresh.',
  },
  {
    id: 'mc-15',
    quote: 'Consistency compounds quietly long before anyone notices the outcome.',
    author: 'Naval Ravikant',
    category: 'discipline',
    actionPrompt: 'Log steady daily units rather than chasing a one-day marathon.',
  },
  {
    id: 'mc-16',
    quote: 'What gets measured gets managed.',
    author: 'Peter Drucker',
    category: 'execution',
    actionPrompt: 'Update your progress numbers right after completing each block.',
  },
];

export function getDailyMotivationIndex(dateKey: string): number {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return hash % MOTIVATIONAL_CARDS.length;
}
