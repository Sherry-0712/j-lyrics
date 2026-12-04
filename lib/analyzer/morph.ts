import { splitLyrics, type RawAnalysis } from './normalize';

/**
 * Free, offline analysis with a morphological analyzer (kuromoji.js + IPADIC, run in the browser).
 * It finds word boundaries, readings, dictionary forms and parts of speech, and spots common
 * grammar by rule. It cannot translate, explain meanings or know lyric-only readings (當て字):
 * those are left for the learner, or for an AI analysis when one is configured.
 */

/** The fields of a kuromoji (IPADIC) token this module reads. */
export interface IpadicToken {
  surface_form: string;
  pos: string;
  pos_detail_1: string;
  basic_form: string;
  reading?: string;
}
export type Tokenize = (text: string) => IpadicToken[];

const KANJI = /[\p{Script=Han}々〆ヶ]/u;
const RUNS = /[\p{Script=Han}々〆ヶ]+|[^\p{Script=Han}々〆ヶ]+/gu;
export const toHiragana = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const safe = (s: string) => s.replace(/\{/g, '｛').replace(/\}/g, '｝').replace(/\|/g, '｜');

/**
 * Puts the reading over the kanji only: 思い出す + おもいだす → {思|おも}い{出|だ}す.
 * Falls back to one reading over the whole word when kana in the word and reading do not line up.
 */
export function toRuby(surface: string, reading: string | undefined): string {
  const text = safe(surface);
  if (!reading || reading === '*' || !KANJI.test(text)) return text;
  const r = toHiragana(reading);
  const runs = text.match(RUNS) ?? [text];
  const pattern = runs.map((run) => (KANJI.test(run) ? '(.+?)' : `(${escapeRe(toHiragana(run))})`)).join('');
  const m = r.match(new RegExp(`^${pattern}$`));
  if (!m) return `{${text}|${r}}`;
  return runs.map((run, i) => (KANJI.test(run) ? `{${run}|${m[i + 1]}}` : run)).join('');
}

const POS_ZH: Record<string, string> = {
  名詞: '名詞',
  動詞: '動詞',
  形容詞: '形容詞',
  副詞: '副詞',
  連体詞: '連體詞',
  接続詞: '接續詞',
  感動詞: '感嘆詞',
};

/** Words worth linking to the dictionary. Particles, auxiliaries and symbols are not. */
function isContent(t: IpadicToken): boolean {
  if (t.pos === '名詞') return !['非自立', '接尾', '数'].includes(t.pos_detail_1);
  if (t.pos === '動詞' || t.pos === '形容詞') return t.pos_detail_1 === '自立';
  return ['副詞', '連体詞', '接続詞', '感動詞'].includes(t.pos);
}

/** Whether `t` belongs to the word before it, as 言え+なかっ+た does in 言えなかった. */
function attaches(t: IpadicToken, head: IpadicToken): boolean {
  const inflecting = head.pos === '動詞' || head.pos === '形容詞';
  if (inflecting && t.pos === '助動詞') return true;
  if (inflecting && (t.pos === '動詞' || t.pos === '形容詞') && (t.pos_detail_1 === '非自立' || t.pos_detail_1 === '接尾')) return true;
  if (inflecting && t.pos === '助詞' && t.pos_detail_1 === '接続助詞' && /^(て|で)$/.test(t.surface_form)) return true;
  if (head.pos === '名詞' && t.pos === '名詞' && t.pos_detail_1 === '接尾') return true;
  return false;
}

interface Group {
  head: IpadicToken;
  parts: IpadicToken[];
  /** Index of the first raw token in the chunk. */
  start: number;
}

function group(tokens: IpadicToken[]): Group[] {
  const out: Group[] = [];
  tokens.forEach((t, i) => {
    const last = out[out.length - 1];
    if (last && last.head.pos === '接頭詞' && t.pos === '名詞') {
      // お+茶, ご+飯: the prefix joins the noun, which becomes the head.
      last.parts.push(t);
      last.head = t;
    } else if (last && attaches(t, last.head)) last.parts.push(t);
    else out.push({ head: t, parts: [t], start: i });
  });
  return out;
}

/** Grammar the rules can spot, as [grammar id, first raw token, last raw token]. */
function findGrammar(tokens: IpadicToken[]): [string, number, number][] {
  const found: [string, number, number][] = [];
  const at = (i: number) => tokens[i];
  tokens.forEach((t, i) => {
    const s = t.surface_form;
    const next = at(i + 1);
    if (t.pos === '助動詞' && t.basic_form === 'たい') found.push(['tai', i, i]);
    else if (t.pos === '助動詞' && t.basic_form === 'ない' && next?.basic_form === 'た') found.push(['nakatta', i, i + 1]);
    else if (t.pos === '助詞' && s === 'のに') found.push(['noni', i, i]);
    else if (t.pos === '助詞' && /^(けど|けれど|けれども)$/.test(s)) found.push(['kedo', i, i]);
    else if (t.pos === '助詞' && s === 'なんて') found.push(['nante', i, i]);
    else if (t.pos === '助詞' && s === 'って') found.push(['tte', i, i]);
    else if (/^(ちゃ|じゃ)(う|っ|お)/.test(s) || t.basic_form === 'ちゃう' || t.basic_form === 'じゃう') found.push(['chau', i, i]);
    else if (t.basic_form === 'てる' || (/^(て|で)$/.test(s) && t.pos === '助詞' && next?.pos === '動詞' && next.basic_form === 'いる'))
      found.push(['te_iru', i, next?.basic_form === 'いる' ? i + 1 : i]);
    else if (t.pos === '名詞' && s === '前' && next?.pos === '助詞' && next.surface_form === 'に') found.push(['mae_ni', i, i + 1]);
    else if (t.pos === '助動詞' && (t.basic_form === 'う' || t.basic_form === 'よう') && at(i - 1)?.pos === '動詞') found.push(['you', i, i]);
    else if (s === 'ん' && t.pos === '名詞' && next?.pos === '助動詞' && /^(だ|です)$/.test(next.basic_form)) found.push(['nda', i, i + 1]);
  });
  return found;
}

/**
 * Turns lyrics into the same raw shape an AI analyzer returns, ready for normalizeAnalysis
 * (which links words already in the dictionary, keeps the original text and drops bad spans).
 */
export function morphAnalyze(lyrics: string, tokenize: Tokenize): RawAnalysis {
  const words: NonNullable<RawAnalysis['words']> = {};
  const idFor = new Map<string, string>();
  const lemmaReading = (lemma: string) =>
    toHiragana(tokenize(lemma).map((t) => (t.reading && t.reading !== '*' ? t.reading : t.surface_form)).join(''));

  const lines = splitLyrics(lyrics).map(({ text }) => {
    const tokens: Record<string, unknown>[] = [];
    const grammar: { id: string; from: number; to: number }[] = [];
    text
      .split(/[ 　]+/)
      .filter(Boolean)
      .forEach((chunk, ci) => {
        if (ci) tokens.push({ sp: true });
        const raw = tokenize(chunk);
        const groups = group(raw);
        const offset = tokens.length;
        const groupOf = (rawIndex: number) => {
          let g = 0;
          for (let k = 0; k < groups.length; k++) if (groups[k].start <= rawIndex) g = k;
          return offset + g;
        };
        for (const g of groups) {
          const r = g.parts.map((p) => toRuby(p.surface_form, p.reading)).join('');
          if (!isContent(g.head) || g.head.pos === '記号') {
            tokens.push({ r });
            continue;
          }
          const lemma = g.head.basic_form && g.head.basic_form !== '*' ? g.head.basic_form : g.head.surface_form;
          const reading = KANJI.test(lemma) ? lemmaReading(lemma) : toHiragana(lemma);
          const key = `${lemma}|${reading}`;
          let id = idFor.get(key);
          if (!id) {
            id = `m${idFor.size + 1}`;
            idFor.set(key, id);
            const pos = g.head.pos === '名詞' && g.head.pos_detail_1 === '代名詞' ? '代名詞' : (POS_ZH[g.head.pos] ?? g.head.pos);
            words[id] = { lemma, reading, meaning: '', pos, jlpt: null, usage: '', examples: [] };
          }
          tokens.push({ r, w: id });
        }
        for (const [id, a, b] of findGrammar(raw)) grammar.push({ id, from: groupOf(a), to: groupOf(b) });
      });
    return { tokens, zh: '', grammar };
  });
  return { lines, words };
}

/**
 * Same as morphAnalyze, for a tokenizer that answers in batches (a Web Worker).
 * A first pass records every string it needs (lyric phrases, then dictionary forms of
 * the words found), fetches them together, and runs again until nothing is missing.
 */
export async function morphAnalyzeAsync(
  lyrics: string,
  tokenizeMany: (texts: string[]) => Promise<IpadicToken[][]>,
): Promise<RawAnalysis> {
  const cache = new Map<string, IpadicToken[]>();
  for (let pass = 0; pass < 4; pass++) {
    const missing = new Set<string>();
    const result = morphAnalyze(lyrics, (s) => {
      const hit = cache.get(s);
      if (!hit) missing.add(s);
      return hit ?? [];
    });
    if (!missing.size) return result;
    const texts = [...missing];
    const tokens = await tokenizeMany(texts);
    texts.forEach((t, i) => cache.set(t, tokens[i] ?? []));
  }
  return morphAnalyze(lyrics, (s) => cache.get(s) ?? []);
}
