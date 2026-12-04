import type { Difficulty, JlptLevel, LevelKey } from './types';

export const JLPT_LEVELS: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
export const LEVEL_KEYS: LevelKey[] = [...JLPT_LEVELS, 'none'];

export const levelKey = (level: JlptLevel | null | undefined): LevelKey => level ?? 'none';

export const levelLabel = (key: LevelKey): string => (key === 'none' ? '未分級' : key);

/** N5 = 1 … N1 = 5. Unlisted words sit in the middle. */
export const levelRank = (key: LevelKey): number =>
  key === 'none' ? 3 : JLPT_LEVELS.indexOf(key) + 1;

/** CSS class that sets `--c` to the level's colour. */
export const levelClass = (key: LevelKey): string => `lv-${key}`;

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  1: '入門',
  2: '初級',
  3: '中級',
  4: '中高級',
  5: '高級',
};

export const difficultyFor = (level: JlptLevel): Difficulty => levelRank(level) as Difficulty;
