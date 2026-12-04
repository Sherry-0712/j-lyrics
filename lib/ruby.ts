import type { TextToken, Token } from './types';

export interface RubySegment {
  base: string;
  rt?: string;
}

const RUBY = /\{([^{}|]+)\|([^{}|]+)\}/g;

/** Splits authoring syntax `{帰|かえ}り{道|みち}` into ruby segments. */
export function parseRuby(text: string): RubySegment[] {
  const out: RubySegment[] = [];
  let last = 0;
  for (const m of text.matchAll(RUBY)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ base: text.slice(last, i) });
    out.push({ base: m[1], rt: m[2] });
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ base: text.slice(last) });
  return out;
}

/** The text as written in the lyrics: 帰り道. */
export const surface = (text: string): string => text.replace(RUBY, '$1');

/** The text as sung, all in kana: かえりみち. */
export const sungReading = (text: string): string => text.replace(RUBY, '$2');

export const isText = (t: Token): t is TextToken => !('sp' in t);

/** The whole line as written, with full-width spaces between phrases. */
export const lineSurface = (tokens: Token[]): string =>
  tokens.map((t) => (isText(t) ? surface(t.r) : '　')).join('');
