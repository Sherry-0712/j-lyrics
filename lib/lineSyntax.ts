import type { GrammarSpan, Token } from './types';

/**
 * One-line text form of a lyric line, used by the lyrics editor:
 *   tokens  `{帰|かえ}り{道|みち}:kaerimichi で _ {君|きみ}:kimi`
 *           space-separated; `_` is a phrase space; `:id` links a dictionary word; `:id!` marks 當て字
 *   grammar `de_place@1 mae_ni@3-4`   (token indexes, from 0)
 */
export function tokensToText(tokens: Token[]): string {
  return tokens.map((t) => ('sp' in t ? '_' : `${t.r}${t.w ? `:${t.w}${t.ateji ? '!' : ''}` : ''}`)).join(' ');
}

export function textToTokens(text: string): Token[] {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part): Token => {
      if (part === '_') return { sp: true };
      const m = part.match(/^(.+?):([A-Za-z0-9_-]+)(!?)$/);
      if (!m) return { r: part };
      return m[3] ? { r: m[1], w: m[2], ateji: true } : { r: m[1], w: m[2] };
    });
}

export function grammarToText(spans: GrammarSpan[]): string {
  return spans.map((g) => `${g.id}@${g.from}${g.to !== g.from ? `-${g.to}` : ''}`).join(' ');
}

export function textToGrammar(text: string): GrammarSpan[] {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((part) => {
      const m = part.match(/^([A-Za-z0-9_-]+)@(\d+)(?:-(\d+))?$/);
      if (!m) return [];
      const from = Number(m[2]);
      return [{ id: m[1], from, to: m[3] ? Number(m[3]) : from }];
    });
}
