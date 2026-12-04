import grammarJson from '@/data/grammar.json';
import { songFiles } from '@/data/songs';
import wordsJson from '@/data/words.json';
import { buildCatalog, type Catalog, type ContentSource } from './catalog';
import { isText } from './ruby';
import type { GrammarPoint, Song, Word } from './types';

/**
 * Bundled content: songs, dictionary and grammar shipped as JSON.
 * Server pages use `bundled` directly; the browser adds the learner's own songs
 * on top through ContentProvider. A database can later replace these files
 * without touching the UI, which only sees a Catalog.
 */
export const bundled: ContentSource = {
  songs: songFiles as Song[],
  words: wordsJson as unknown as Record<string, Word>,
  grammar: grammarJson as unknown as Record<string, GrammarPoint>,
};

export const bundledCatalog: Catalog = buildCatalog(bundled);

export const getBundledSong = (slug: string) => bundledCatalog.getSong(slug);

/** Problems in a set of songs and its dictionary; empty when everything links up. */
export function validateContent(src: ContentSource = bundled): string[] {
  const { songs, words, grammar } = src;
  const errors: string[] = [];
  const slugs = new Set<string>();
  for (const song of songs) {
    if (slugs.has(song.slug)) errors.push(`duplicate slug ${song.slug}`);
    slugs.add(song.slug);
    errors.push(...validateSong(song, words, grammar));
  }
  return errors;
}

export function validateSong(song: Song, words: Record<string, Word>, grammar: Record<string, GrammarPoint>): string[] {
  const errors: string[] = [];
  if (!song.lines.length) errors.push(`${song.slug}: no lines`);
  song.lines.forEach((line, li) => {
    const at = `第 ${li + 1} 句`;
    line.tokens.forEach((t, ti) => {
      if (isText(t) && t.w && !words[t.w]) errors.push(`${at} 第 ${ti + 1} 個詞：字典裡沒有 ${t.w}`);
      if (isText(t) && /[{}|]/.test(t.r.replace(/\{[^{}|]+\|[^{}|]+\}/g, '')))
        errors.push(`${at} 第 ${ti + 1} 個詞：假名格式錯誤 ${t.r}`);
    });
    for (const g of line.grammar) {
      if (!grammar[g.id]) errors.push(`${at}：文法 ${g.id} 不存在`);
      if (g.from < 0 || g.to >= line.tokens.length || g.from > g.to)
        errors.push(`${at}：文法 ${g.id} 範圍 ${g.from}-${g.to} 超出句子`);
    }
    const spans = [...line.grammar].sort((a, b) => a.from - b.from);
    for (let i = 1; i < spans.length; i++)
      if (spans[i].from <= spans[i - 1].to) errors.push(`${at}：文法 ${spans[i - 1].id} 與 ${spans[i].id} 範圍重疊`);
  });
  return errors;
}
