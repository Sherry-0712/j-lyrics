import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extractJson } from '../lib/analyzer/llm';
import { LlmAnalyzer } from '../lib/analyzer/llm';
import { normalizeAnalysis, splitLyrics } from '../lib/analyzer/normalize';
import { PlainAnalyzer } from '../lib/analyzer/plain';
import { bundled, bundledCatalog, validateSong } from '../lib/content';
import { emptyProgress, markSeen } from '../lib/progress/state';
import { buildQuiz } from '../lib/quiz';
import { applyReview, dueNow, reviewQueue, schedule } from '../lib/srs';

const DAY = 86_400_000;

test('review intervals grow when remembered and reset when forgotten', () => {
  const now = 0;
  let c = schedule(undefined, 'good', now);
  assert.equal(c.interval, 1);
  c = schedule(c, 'good', now);
  assert.equal(c.interval, 3);
  c = schedule(c, 'good', now);
  assert.equal(c.interval, 8);
  const lapsed = schedule(c, 'again', now);
  assert.equal(lapsed.interval, 0);
  assert.equal(lapsed.lapses, 1);
  assert.ok(lapsed.due - now < DAY);
});

test('reviews update familiarity: a week or more counts as familiar', () => {
  let s = emptyProgress();
  s = applyReview(s, 'w:kimi', 'good', 0);
  assert.equal(s.familiarity.kimi, 1);
  s.srs['w:kimi'] = { due: 0, interval: 6, ease: 2.5, reps: 3, lapses: 0 };
  s = applyReview(s, 'w:kimi', 'good', 0);
  assert.equal(s.familiarity.kimi, 2);
  s = applyReview(s, 'w:kimi', 'again', 0);
  assert.equal(s.familiarity.kimi, 0);
});

test('the queue holds due items first, then new seen words', () => {
  let s = markSeen(emptyProgress(), 'kimi', 0);
  s = markSeen(s, 'koe', 0);
  s = applyReview(s, 'w:koe', 'good', 0);
  const q = reviewQueue(s, bundledCatalog, 2 * DAY);
  assert.deepEqual(q.due, ['w:koe']);
  assert.deepEqual(q.fresh, ['w:kimi']);
  const later = dueNow(s, 'w:yume', 5);
  assert.ok(reviewQueue(later, bundledCatalog, 5).due.includes('w:yume'));
});

test('quiz questions have one right answer among distinct options', () => {
  const qs = buildQuiz(bundledCatalog, { kind: 'mixed', count: 10, seed: 42 });
  assert.equal(qs.length, 10);
  for (const q of qs) {
    assert.equal(new Set(q.options).size, q.options.length);
    const w = bundledCatalog.words[q.wordId];
    assert.equal(q.options[q.answer], q.kind === 'meaning' ? w.meaning : w.reading);
  }
  assert.deepEqual(buildQuiz(bundledCatalog, { kind: 'meaning', count: 5, seed: 7 }), buildQuiz(bundledCatalog, { kind: 'meaning', count: 5, seed: 7 }));
  const n5 = buildQuiz(bundledCatalog, { kind: 'reading', count: 50, seed: 1, levels: ['N5'], songSlug: 'haru' });
  assert.ok(n5.every((q) => bundledCatalog.words[q.wordId].jlpt === 'N5'));
});

const dict = { words: bundled.words, grammar: bundled.grammar };
const meta = { slug: 'my-x', title: 'T', artist: '' };

test('analysis keeps the original text and reuses dictionary entries', () => {
  const lyrics = '君の声を 思い出す\n\n夢を見た';
  const raw = {
    lines: [
      { tokens: [{ r: '{君|きみ}', w: 'k' }, { r: 'の' }, { r: '{声|こえ}', w: 'koe' }, { r: 'を' }, { sp: true }, { r: '{思|おも}い{出|だ}す', w: 'omoi' }], zh: '想起你的聲音', grammar: [{ id: 'ta', from: 5, to: 5 }, { id: 'zzz', from: 0, to: 0 }] },
      { tokens: [{ r: '{夢|ゆめ}', w: 'yume' }, { r: 'を見る' }], zh: '做了夢', grammar: [] },
    ],
    words: {
      k: { lemma: '君', reading: 'きみ', meaning: '你', pos: '代名詞', jlpt: 'N4' },
      omoi: { lemma: '思い出す', reading: 'おもいだす', meaning: '想起', pos: '動詞', jlpt: 'N4' },
    },
  };
  const r = normalizeAnalysis(raw, lyrics, meta, dict);
  const l0 = r.song.lines[0];
  assert.equal((l0.tokens[0] as { w: string }).w, 'kimi', 'reuses existing 君');
  assert.equal((l0.tokens[5] as { w: string }).w, 'omoidasu', 'reuses existing 思い出す');
  assert.deepEqual(l0.grammar, [{ id: 'ta', from: 5, to: 5 }], 'drops unknown grammar');
  assert.deepEqual(r.newWords, {});
  // Line 2 spelled 夢を見る instead of 夢を見た: original text wins, annotation dropped.
  assert.equal(r.song.lines[1].tokens.map((t) => ('r' in t ? t.r : ' ')).join(''), '夢を見た');
  assert.ok(r.song.lines[1].sectionStart);
  assert.ok(r.warnings.some((w) => w.includes('第 2 句')));
  assert.deepEqual(validateSong(r.song, { ...dict.words, ...r.newWords }, dict.grammar), []);
});

test('new words get unique ids and stay only if used', () => {
  const raw = {
    lines: [{ tokens: [{ r: '{桜|さくら}', w: 'sakura' }], zh: '櫻花', grammar: [] }],
    words: { sakura: { lemma: '桜', reading: 'さくら', meaning: '櫻花', pos: '名詞', jlpt: 'N9' }, unused: { lemma: '空', reading: 'から', meaning: '空的', pos: '名詞' } },
  };
  const r = normalizeAnalysis(raw, '桜', meta, dict);
  assert.deepEqual(Object.keys(r.newWords), ['u_sakura']);
  assert.equal(r.newWords.u_sakura.jlpt, null, 'invalid level becomes unlisted');
});

test('model replies with code fences still parse; the analyzer runs end to end', async () => {
  assert.deepEqual(extractJson('好的：\n```json\n{"lines":[]}\n```'), { lines: [] });
  const fake = async () => JSON.stringify({ lines: [{ tokens: [{ r: '{春|はる}', w: 'haru' }, { r: 'が' }, { r: '{来|き}た', w: 'kuru' }], zh: '春天來了', grammar: [{ id: 'ta', from: 2, to: 2 }] }] });
  const r = await new LlmAnalyzer(fake, dict).analyze({ lyrics: '春が来た', title: '春' });
  assert.equal(r.song.lines[0].tokens.length, 3);
  assert.equal(r.song.title, '春');
  assert.equal(r.warnings.length, 0);
});

test('plain analysis splits lines, phrases and verses', async () => {
  assert.deepEqual(splitLyrics('a\n\n\nb\nc').map((l) => l.sectionStart), [false, true, false]);
  const { song } = await new PlainAnalyzer().analyze({ lyrics: 'あいう えお\n\nかきく', title: 'テスト' });
  assert.equal(song.lines.length, 2);
  assert.equal(song.lines[0].tokens.length, 3);
  assert.ok(song.lines[1].sectionStart);
  assert.equal(song.source, 'user');
});

test('results reuse or avoid the learner’s own dictionary ids', async () => {
  const { reconcileWithLibrary } = await import('../lib/analyzer/normalize');
  const mine = { u_sakura: { id: 'u_sakura', lemma: '桜', reading: 'さくら', meaning: '櫻', pos: '名詞', jlpt: null, usage: '', examples: [] },
    u_hoshi: { id: 'u_hoshi', lemma: '干す', reading: 'ほす', meaning: '曬', pos: '動詞', jlpt: null, usage: '', examples: [] } };
  const raw = { lines: [{ tokens: [{ r: '{桜|さくら}', w: 'sakura' }, { r: '{星|ほし}', w: 'hoshi' }], zh: '櫻花星星', grammar: [] }],
    words: { sakura: { lemma: '桜', reading: 'さくら', meaning: '櫻花', pos: '名詞' }, hoshi: { lemma: '星', reading: 'ほし', meaning: '星星', pos: '名詞' } } };
  const r = reconcileWithLibrary(normalizeAnalysis(raw, '桜星', meta, dict), mine);
  const ws = r.song.lines[0].tokens.map((t) => ('w' in t ? t.w : ''));
  assert.deepEqual(ws, ['u_sakura', 'u_hoshi_2']);
  assert.deepEqual(Object.keys(r.newWords), ['u_hoshi_2']);
});
