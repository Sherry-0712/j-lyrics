'use client';

import type { ReactNode } from 'react';
import { levelClass, levelKey, levelLabel, levelRank } from '@/lib/jlpt';
import { isText, surface } from '@/lib/ruby';
import type { JlptLevel, LyricLine } from '@/lib/types';
import { useCatalog } from '../providers/ContentProvider';
import { usePanel } from '../providers/PanelProvider';
import { Ruby } from '../ui';

interface Props {
  line: LyricLine;
  lineIndex: number;
  slug: string;
  /** Learner level; words at or below it are toned down when `dimAtOrBelow` is set. */
  dimAtOrBelow?: JlptLevel | null;
  /** Tokens whose furigana the learner has revealed in 互動 mode, as `${line}:${token}`. */
  revealed?: Set<string>;
  onReveal?: (key: string) => void;
  className?: string;
}

/**
 * One lyric line: the original text with furigana above kanji, a JLPT marker under each
 * dictionary word and a dotted underline under each grammar span. Words are buttons.
 */
export function LyricText({ line, lineIndex, slug, dimAtOrBelow, revealed, onReveal, className = '' }: Props) {
  const panel = usePanel();
  const { words, grammar: grammarDict } = useCatalog();
  const t = panel.target;
  const activeToken = t?.kind === 'word' && t.slug === slug && t.line === lineIndex ? t.token : undefined;

  const tokenEl = (i: number): ReactNode => {
    const tok = line.tokens[i];
    if (!isText(tok)) return <span key={i} className="sp" />;
    const word = tok.w ? words[tok.w] : undefined;
    if (!word) {
      return (
        <span key={i} className="pl">
          <Ruby text={tok.r} />
        </span>
      );
    }
    const key = levelKey(word.jlpt);
    const dim = dimAtOrBelow && key !== 'none' && levelRank(key) <= levelRank(dimAtOrBelow);
    const id = `${lineIndex}:${i}`;
    const cls = ['tk', levelClass(key), dim && 'dim', activeToken === i && 'cur', revealed?.has(id) && 'rev']
      .filter(Boolean)
      .join(' ');
    return (
      <button
        key={i}
        type="button"
        className={cls}
        aria-label={`${surface(tok.r)}，${levelLabel(key)}`}
        onClick={(e) => {
          onReveal?.(id);
          panel.open({ kind: 'word', wordId: word.id, slug, line: lineIndex, token: i }, e.currentTarget.closest<HTMLElement>('[data-line]'));
        }}
      >
        <Ruby text={tok.r} />
      </button>
    );
  };

  const spans = [...line.grammar].sort((a, b) => a.from - b.from);
  const out: ReactNode[] = [];
  for (let i = 0; i < line.tokens.length; ) {
    const span = spans.find((s) => s.from === i);
    const g = span && grammarDict[span.id];
    if (span && g) {
      const inner: ReactNode[] = [];
      for (let j = span.from; j <= span.to; j++) inner.push(tokenEl(j));
      out.push(
        <span key={`g${i}`} className={`gr ${levelClass(levelKey(g.jlpt))}`}>
          {inner}
        </span>,
      );
      i = span.to + 1;
    } else {
      out.push(tokenEl(i));
      i++;
    }
  }

  return (
    <p className={`ja ${className}`} lang="ja">
      {out}
    </p>
  );
}

/** Buttons under a line, one per grammar point it uses. */
export function GrammarChips({ line, lineIndex, slug }: { line: LyricLine; lineIndex: number; slug: string }) {
  const panel = usePanel();
  const { grammar: grammarDict } = useCatalog();
  const ids = [...new Set(line.grammar.map((g) => g.id))].filter((id) => grammarDict[id]);
  if (!ids.length) return null;
  return (
    <div className="gch">
      {ids.map((id) => {
        const g = grammarDict[id];
        return (
          <button
            key={id}
            type="button"
            className={`gbtn ${levelClass(levelKey(g.jlpt))}`}
            onClick={(e) =>
              panel.open({ kind: 'grammar', grammarId: id, slug, line: lineIndex }, e.currentTarget.closest<HTMLElement>('[data-line]'))
            }
          >
            <span lang="ja">{g.name.replace(/（[^（]*）$/, '')}</span>
            <em>{g.classical ? '文語' : levelLabel(levelKey(g.jlpt))}</em>
          </button>
        );
      })}
    </div>
  );
}
