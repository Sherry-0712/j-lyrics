import type { JlptLevel } from './types';

/** 完整 shows every furigana; 互動 hides them until a word is tapped; 進階 hides them all. */
export type FuriganaMode = 'full' | 'interactive' | 'hidden';
export type HighlightMode = 'all' | 'above-level';

export interface ReaderSettings {
  /** Self-assessed level; drives recommendations and "above my level" highlighting. */
  level: JlptLevel;
  furigana: FuriganaMode;
  showTranslation: boolean;
  highlight: HighlightMode;
}

export const defaultSettings: ReaderSettings = {
  level: 'N5',
  furigana: 'full',
  showTranslation: true,
  highlight: 'all',
};

export const FURIGANA_LABELS: Record<FuriganaMode, string> = { full: '完整', interactive: '互動', hidden: '進階' };
export const FURIGANA_HINTS: Record<FuriganaMode, string> = {
  full: '完整顯示所有假名',
  interactive: '互動顯示：點單字才顯示假名',
  hidden: '進階閱讀：隱藏所有假名',
};
export const nextFurigana = (m: FuriganaMode): FuriganaMode =>
  m === 'full' ? 'interactive' : m === 'interactive' ? 'hidden' : 'full';

const KEY = 'jlyrics:settings:v1';
const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];

export function loadSettings(): ReaderSettings {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Partial<ReaderSettings> | null;
    if (!raw) return defaultSettings;
    return {
      level: LEVELS.includes(raw.level as string) ? (raw.level as JlptLevel) : defaultSettings.level,
      furigana: raw.furigana && raw.furigana in FURIGANA_LABELS ? raw.furigana : defaultSettings.furigana,
      showTranslation: typeof raw.showTranslation === 'boolean' ? raw.showTranslation : true,
      highlight: raw.highlight === 'above-level' ? 'above-level' : 'all',
    };
  } catch {
    return defaultSettings;
  }
}

export function saveSettings(s: ReaderSettings) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
