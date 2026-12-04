import assert from 'node:assert/strict';
import { test } from 'node:test';
import { songHref } from '../lib/catalog';
import { bundled, bundledCatalog as c, validateContent } from '../lib/content';
import { computeSongStats } from '../lib/difficulty';
import { recommend } from '../lib/recommend';

const stats = () => c.songs.map((s) => c.getStats(s.slug));

test('content files link up: every word, grammar id and range exists', () => {
  assert.deepEqual(validateContent(), []);
});

test('each song has lines and a translation for every line', () => {
  for (const s of c.songs) {
    assert.ok(s.lines.length > 0, s.slug);
    for (const l of s.lines) assert.ok(l.zh.length > 0, `${s.slug}: missing translation`);
  }
});

test('word book keeps one entry per word with every line it appears on', () => {
  const st = c.getStats('haru');
  assert.equal(new Set(st.wordIds).size, st.wordIds.length);
  assert.deepEqual(st.wordLines.kuru, [0, 1]);
  assert.deepEqual(st.wordLines.saku, [2, 3]);
});

test('difficulty mixes vocabulary, grammar and expressions', () => {
  assert.equal(c.getStats('haru').difficulty, 1);
  assert.equal(c.getStats('kaerimichi').difficulty, 2);
  // Mostly N5–N3 words, but classical grammar and lyric readings push it up.
  assert.equal(c.getStats('furusato').difficulty, 4);
});

test('distribution counts unique words per level', () => {
  const st = c.getStats('haru');
  const total = Object.values(st.distribution).reduce((a, b) => a + b, 0);
  assert.equal(total, st.wordIds.length);
  assert.equal(st.distribution.none, 1); // 野
});

test('a song with no grammar or special readings stays at the easy end', () => {
  const song = { ...bundled.songs[1], lines: [{ tokens: [{ r: '{春|はる}', w: 'haru' }], zh: '春', grammar: [], startMs: null }] };
  assert.equal(computeSongStats(song, bundled.words, bundled.grammar).difficulty, 1);
});

test('recommendations split songs around the learner level', () => {
  const r = recommend(stats(), 'N4');
  assert.deepEqual(r.fit, ['kaerimichi']);
  assert.deepEqual(r.easier, ['haru']);
  assert.deepEqual(r.harder, ['furusato']);
  assert.deepEqual(recommend(stats(), 'N5').fit, ['haru']);
});

test('knowing a song’s words makes it easier for that learner', () => {
  const r = recommend(stats(), 'N4', { kaerimichi: 1 });
  assert.ok(r.easier.includes('kaerimichi'));
});

test('song links: static pages for bundled songs, query page for the learner’s own', () => {
  assert.equal(songHref({ slug: 'haru', source: 'public-domain' }, 'study', 2), '/songs/haru/study?line=3');
  assert.equal(songHref({ slug: 'haru', source: 'public-domain' }, 'lyrics', 0), '/songs/haru#line-1');
  assert.equal(songHref({ slug: 'my-1', source: 'user' }, 'vocab'), '/my/song?id=my-1&view=vocab');
  assert.equal(songHref({ slug: 'my-1', source: 'user' }, 'lyrics', 4), '/my/song?id=my-1#line-5');
});
