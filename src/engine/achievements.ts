import { dayKey, type Progress } from './progress';

export type Achievement = {
  id: string;
  name: string;
  description: string;
  icon: string;
  earned: (p: Progress, now: number) => boolean;
};

export const ACHIEVEMENTS: readonly Achievement[] = [
  {
    id: 'streak5',
    name: 'Warmed Up',
    description: 'Get a 5-step streak.',
    icon: '🔥',
    earned: (p) => p.bestStreak >= 5,
  },
  {
    id: 'streak10',
    name: 'Locked In',
    description: 'Get a 10-step streak.',
    icon: '⚡',
    earned: (p) => p.bestStreak >= 10,
  },
  {
    id: 'waveform20',
    name: 'Edge Reader',
    description: 'Answer 20 waveform edges correctly.',
    icon: '📈',
    earned: (p) => p.waveformEdgesCorrect >= 20,
  },
  {
    id: 'bossPerfect',
    name: 'Override Master',
    description: 'Finish a Clear Boss with every step right.',
    icon: '👑',
    earned: (p) => p.bossPerfect >= 1,
  },
  {
    id: 'threeBlocks',
    name: 'Triple Block',
    description: 'Complete 3 blocks in one day.',
    icon: '🏆',
    earned: (p, now) => (p.blocksByDay[dayKey(now)] ?? 0) >= 3,
  },
];

/** Unlock anything newly earned. Returns the updated progress and the new achievements. */
export function checkAchievements(p: Progress, now: number): { progress: Progress; unlocked: Achievement[] } {
  const unlocked = ACHIEVEMENTS.filter((a) => !(a.id in p.achievements) && a.earned(p, now));
  if (unlocked.length === 0) return { progress: p, unlocked };
  const achievements = { ...p.achievements };
  for (const a of unlocked) achievements[a.id] = now;
  return { progress: { ...p, achievements }, unlocked };
}
