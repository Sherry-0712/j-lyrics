import { JLPT_LEVELS } from '../jlpt';
import { isText, surface } from '../ruby';
import type { Example, GrammarPoint, GrammarSpan, JlptLevel, LyricLine, Song, Token, Word } from '../types';
import type { AnalysisResult } from './types';

/**
 * What a model (or any analyzer) is asked to return. It comes from outside the app,
 * so every field is typed `unknown` and checked before use.
 */
export interface RawAnalysis {
  lines?: { tokens?: unknown[]; zh?: unknown; grammar?: unknown[] }[];
  words?: Record<string, Record<string, unknown>>;
  grammar?: Record<string, Record<string, unknown>>;
}

export interface Dictionary {
  words: Record<string, Word>;
  grammar: Record<string, GrammarPoint>;
}

/** Splits pasted lyrics into lyric lines and remembers where verses start. */
export function splitLyrics(lyrics: string): { text: string; sectionStart: boolean }[] {
  const out: { text: string; sectionStart: boolean }[] = [];
  let gap = false;
  for (const row of lyrics.replace(/\r\n?/g, '\n').split('\n')) {
    const text = row.trim();
    if (!text) {
      gap = out.length > 0;
      continue;
    }
    out.push({ text, sectionStart: gap });
    gap = false;
  }
  return out;
}

const compact = (s: string) => s.replace(/[\s　]+/g, '');
const escapeRuby = (s: string) => s.replace(/\{/g, '｛').replace(/\}/g, '｝').replace(/\|/g, '｜');

/** A line with no analysis: phrases split on spaces, nothing linked. */
export function plainTokens(text: string): Token[] {
  return text
    .split(/[ 　]+/)
    .filter(Boolean)
    .flatMap((p, i) => (i ? [{ sp: true as const }, { r: escapeRuby(p) }] : [{ r: escapeRuby(p) }]));
}

const str = (v: unknown, fallback = '') => (typeof v === 'string' ? v : fallback);
const level = (v: unknown): JlptLevel | null => (JLPT_LEVELS.includes(v as JlptLevel) ? (v as JlptLevel) : null);
const examples = (v: unknown): Example[] =>
  Array.isArray(v)
    ? v.flatMap((e) => (e && typeof e === 'object' && typeof e.ja === 'string' ? [{ ja: e.ja, zh: str(e.zh) }] : [])).slice(0, 3)
    : [];
const safeId = (s: string) => s.toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'x';

/**
 * Turns an analyzer's raw output into a song that the reader can trust:
 * - the original lyric text is never changed: a line whose tokens do not spell it exactly falls back to plain text
 * - words already in the dictionary (same lemma and reading) reuse its entry; new ones get unique ids
 * - grammar reuses existing ids; spans outside the line or overlapping are dropped
 */
export function normalizeAnalysis(
  raw: RawAnalysis,
  lyrics: string,
  meta: { slug: string; title: string; artist: string },
  dict: Dictionary,
): AnalysisResult {
  const source = splitLyrics(lyrics);
  const warnings: string[] = [];
  const newWords: Record<string, Word> = {};
  const newGrammar: Record<string, GrammarPoint> = {};
  const wordIdMap = new Map<string, string>();
  const grammarIdMap = new Map<string, string>();
  const byLemma = new Map(Object.values(dict.words).map((w) => [`${w.lemma}|${w.reading}`, w.id]));

  const unique = (base: string, taken: (id: string) => boolean) => {
    let id = base;
    for (let n = 2; taken(id); n++) id = `${base}_${n}`;
    return id;
  };

  for (const [rawId, w] of Object.entries(raw.words ?? {})) {
    const lemma = str(w.lemma).trim();
    const reading = str(w.reading).trim();
    if (!lemma || !reading) continue;
    const existing = byLemma.get(`${lemma}|${reading}`);
    if (existing) {
      wordIdMap.set(rawId, existing);
      continue;
    }
    const id = unique(`u_${safeId(rawId)}`, (x) => !!dict.words[x] || !!newWords[x]);
    newWords[id] = {
      id,
      lemma,
      reading,
      meaning: str(w.meaning, '（待補）'),
      pos: str(w.pos, '—'),
      jlpt: level(w.jlpt),
      usage: str(w.usage),
      examples: examples(w.examples),
      ...(str(w.note) ? { note: str(w.note) } : {}),
    };
    byLemma.set(`${lemma}|${reading}`, id);
    wordIdMap.set(rawId, id);
  }

  for (const [rawId, g] of Object.entries(raw.grammar ?? {})) {
    if (dict.grammar[rawId]) {
      grammarIdMap.set(rawId, rawId);
      continue;
    }
    const name = str(g.name).trim();
    if (!name) continue;
    const same = Object.values(dict.grammar).find((x) => x.name === name);
    if (same) {
      grammarIdMap.set(rawId, same.id);
      continue;
    }
    const id = unique(`u_${safeId(rawId)}`, (x) => !!dict.grammar[x] || !!newGrammar[x]);
    newGrammar[id] = {
      id,
      name,
      jlpt: level(g.jlpt),
      structure: str(g.structure),
      explanation: str(g.explanation, '（待補）'),
      usage: str(g.usage),
      examples: examples(g.examples),
      similar: str(g.similar),
      ...(g.classical === true ? { classical: true } : {}),
      ...(g.colloquial === true ? { colloquial: true } : {}),
    };
    grammarIdMap.set(rawId, id);
  }
  // Grammar referenced by spans with an existing id but no entry in raw.grammar.
  for (const id of Object.keys(dict.grammar)) if (!grammarIdMap.has(id)) grammarIdMap.set(id, id);
  for (const w of Object.values(dict.words)) if (!wordIdMap.has(w.id)) wordIdMap.set(w.id, w.id);

  const lines: LyricLine[] = source.map(({ text, sectionStart }, i) => {
    const r = raw.lines?.[i];
    const zh = str(r?.zh).trim();
    let tokens = parseTokens(r?.tokens, wordIdMap);
    const spelled = tokens.map((t) => (isText(t) ? surface(t.r) : '')).join('');
    if (!tokens.length || compact(spelled) !== compact(text)) {
      if (r) warnings.push(`第 ${i + 1} 句：分析結果和原文不一致，已保留原文、取消標註`);
      tokens = plainTokens(text);
    }
    const grammar = parseSpans(r?.grammar, grammarIdMap, tokens.length);
    if (!zh) warnings.push(`第 ${i + 1} 句：缺少翻譯`);
    return { tokens, zh, grammar, startMs: null, ...(sectionStart ? { sectionStart: true } : {}) };
  });
  if ((raw.lines?.length ?? 0) !== source.length && raw.lines)
    warnings.push(`分析結果有 ${raw.lines.length} 句，原文有 ${source.length} 句；請檢查對應是否正確`);

  // Only keep new dictionary entries that a line actually uses.
  const usedW = new Set(lines.flatMap((l) => l.tokens.flatMap((t) => (isText(t) && t.w ? [t.w] : []))));
  const usedG = new Set(lines.flatMap((l) => l.grammar.map((g) => g.id)));
  const song: Song = {
    slug: meta.slug,
    title: meta.title,
    titleReading: '',
    artist: meta.artist,
    credit: '使用者上傳・僅存於本機',
    year: null,
    source: 'user',
    cover: coverFor(meta.title),
    youtubeId: null,
    offsetMs: 0,
    lines,
  };
  return {
    song,
    newWords: Object.fromEntries(Object.entries(newWords).filter(([id]) => usedW.has(id))),
    newGrammar: Object.fromEntries(Object.entries(newGrammar).filter(([id]) => usedG.has(id))),
    warnings,
  };
}

function parseTokens(v: unknown, ids: Map<string, string>): Token[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((t): Token[] => {
    if (!t || typeof t !== 'object') return [];
    const o = t as Record<string, unknown>;
    if (o.sp === true) return [{ sp: true }];
    if (typeof o.r !== 'string' || !o.r) return [];
    const r = o.r.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (m, base: string, rt: string) => (base && rt ? m : base));
    const w = typeof o.w === 'string' ? ids.get(o.w) : undefined;
    return [w ? (o.ateji === true ? { r, w, ateji: true } : { r, w }) : { r }];
  });
}

function parseSpans(v: unknown, ids: Map<string, string>, length: number): GrammarSpan[] {
  if (!Array.isArray(v)) return [];
  const spans = v
    .flatMap((g): GrammarSpan[] => {
      if (!g || typeof g !== 'object') return [];
      const o = g as Record<string, unknown>;
      const id = typeof o.id === 'string' ? ids.get(o.id) : undefined;
      const from = Number(o.from);
      const to = Number(o.to ?? o.from);
      if (!id || !Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to >= length || from > to) return [];
      return [{ id, from, to }];
    })
    .sort((a, b) => a.from - b.from);
  return spans.filter((s, i) => i === 0 || s.from > spans[i - 1].to);
}

const PALETTE: [string, string][] = [
  ['#e9a07a', '#7f5a8c'],
  ['#7fa7b8', '#3d5a46'],
  ['#f2b8c0', '#8fb58a'],
  ['#9cc2c9', '#5b4a62'],
  ['#f0c27b', '#4b6584'],
  ['#c9b6a0', '#6b4f6e'],
];

/** A stable cover for a user song, picked from its title. */
export function coverFor(title: string): Song['cover'] {
  let h = 0;
  for (const ch of title) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  const [from, to] = PALETTE[h % PALETTE.length];
  const glyph = [...title].find((c) => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}A-Za-z]/u.test(c)) ?? '歌';
  return { from, to, glyph };
}

/**
 * The server only knows the bundled dictionary. Before saving, line the result up with the
 * learner's own entries: reuse a word they already have (same lemma and reading), and
 * rename new ids that would overwrite one of theirs.
 */
export function reconcileWithLibrary(result: AnalysisResult, libWords: Record<string, Word>): AnalysisResult {
  const byLemma = new Map(Object.values(libWords).map((w) => [`${w.lemma}|${w.reading}`, w.id]));
  const rename = new Map<string, string>();
  const newWords: Record<string, Word> = {};
  for (const w of Object.values(result.newWords)) {
    const existing = byLemma.get(`${w.lemma}|${w.reading}`);
    if (existing) {
      rename.set(w.id, existing);
      continue;
    }
    let id = w.id;
    for (let n = 2; libWords[id] || newWords[id]; n++) id = `${w.id}_${n}`;
    rename.set(w.id, id);
    newWords[id] = { ...w, id };
  }
  const lines = result.song.lines.map((l) => ({
    ...l,
    tokens: l.tokens.map((t) => (isText(t) && t.w && rename.has(t.w) ? { ...t, w: rename.get(t.w)! } : t)),
  }));
  return { ...result, song: { ...result.song, lines }, newWords };
}
