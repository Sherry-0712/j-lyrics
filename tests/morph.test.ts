import assert from 'node:assert/strict';
import { test } from 'node:test';
import { morphAnalyze, toRuby, type IpadicToken, type Tokenize } from '../lib/analyzer/morph';
import { normalizeAnalysis } from '../lib/analyzer/normalize';
import { bundled } from '../lib/content';

const T = (surface_form: string, pos: string, pos_detail_1: string, basic_form: string, reading?: string): IpadicToken => ({
  surface_form, pos, pos_detail_1, basic_form, reading,
});

/** What kuromoji (IPADIC) returns for these inputs. */
const FAKE: Record<string, IpadicToken[]> = {
  忘れたいのに: [T('忘れ', '動詞', '自立', '忘れる', 'ワスレ'), T('たい', '助動詞', '*', 'たい', 'タイ'), T('のに', '助詞', '接続助詞', 'のに', 'ノニ')],
  忘れる: [T('忘れる', '動詞', '自立', '忘れる', 'ワスレル')],
  言えなかった言葉が: [
    T('言え', '動詞', '自立', '言える', 'イエ'), T('なかっ', '助動詞', '*', 'ない', 'ナカッ'), T('た', '助動詞', '*', 'た', 'タ'),
    T('言葉', '名詞', '一般', '言葉', 'コトバ'), T('が', '助詞', '格助詞', 'が', 'ガ'),
  ],
  言える: [T('言える', '動詞', '自立', '言える', 'イエル')],
  言葉: [T('言葉', '名詞', '一般', '言葉', 'コトバ')],
  涙が: [T('涙', '名詞', '一般', '涙', 'ナミダ'), T('が', '助詞', '格助詞', 'が', 'ガ')],
  涙: [T('涙', '名詞', '一般', '涙', 'ナミダ')],
  前に: [T('前', '名詞', '副詞可能', '前', 'マエ'), T('に', '助詞', '格助詞', 'に', 'ニ')],
  前: [T('前', '名詞', '副詞可能', '前', 'マエ')],
};
const tokenize: Tokenize = (s) => {
  const t = FAKE[s];
  if (!t) throw new Error(`no fake tokens for ${s}`);
  return t;
};

test('furigana goes over the kanji only', () => {
  assert.equal(toRuby('思い出す', 'オモイダス'), '{思|おも}い{出|だ}す');
  assert.equal(toRuby('夕焼け', 'ユウヤケ'), '{夕焼|ゆうや}け');
  assert.equal(toRuby('メロディー', 'メロディー'), 'メロディー');
  assert.equal(toRuby('が', 'ガ'), 'が');
  assert.equal(toRuby('今日', 'キョウ'), '{今日|きょう}');
  assert.equal(toRuby('明日', undefined), '明日');
});

test('a verb and its auxiliaries become one tappable word', () => {
  const raw = morphAnalyze('言えなかった言葉が', tokenize);
  const toks = raw.lines![0].tokens as { r: string; w?: string }[];
  assert.deepEqual(toks.map((t) => t.r), ['{言|い}えなかった', '{言葉|ことば}', 'が']);
  assert.equal(raw.words![toks[0].w!].lemma, '言える');
  assert.equal(raw.words![toks[0].w!].reading, 'いえる');
  assert.deepEqual(raw.lines![0].grammar, [{ id: 'nakatta', from: 0, to: 0 }]);
});

test('spaces, grammar spans and dictionary reuse survive normalisation', () => {
  const lyrics = '忘れたいのに 涙が\n\n前に';
  const r = normalizeAnalysis(morphAnalyze(lyrics, tokenize), lyrics, { slug: 'my-m', title: 'm', artist: '' }, bundled);
  const l0 = r.song.lines[0];
  assert.equal(l0.tokens.length, 5); // 忘れたい のに _ 涙 が
  assert.equal((l0.tokens[0] as { w: string }).w, 'wasureru', 'reuses the existing dictionary entry');
  assert.equal((l0.tokens[3] as { w: string }).w, 'namida');
  assert.deepEqual(l0.grammar, [{ id: 'tai', from: 0, to: 0 }, { id: 'noni', from: 1, to: 1 }]);
  assert.deepEqual(r.song.lines[1].grammar, [{ id: 'mae_ni', from: 0, to: 1 }]);
  assert.ok(r.song.lines[1].sectionStart);
});

test('batch tokenizer gives the same result in a few round trips', async () => {
  const { morphAnalyzeAsync, morphAnalyze } = await import('../lib/analyzer/morph');
  let calls = 0;
  const many = async (texts: string[]) => {
    calls++;
    return texts.map(tokenize);
  };
  const lyrics = '忘れたいのに 涙が\n言えなかった言葉が';
  assert.deepEqual(await morphAnalyzeAsync(lyrics, many), morphAnalyze(lyrics, tokenize));
  assert.ok(calls <= 2, `${calls} round trips`);
});
