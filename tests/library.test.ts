import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildCatalog } from '../lib/catalog';
import { bundled } from '../lib/content';
import { deleteUserSong, emptyLibrary, normalizeLibrary, saveUserSong, setTiming } from '../lib/library';
import { grammarToText, textToGrammar, textToTokens, tokensToText } from '../lib/lineSyntax';
import type { Song } from '../lib/types';
import { currentLine, formatTime, lineEnd, parseYouTubeId } from '../lib/youtube';

const mySong: Song = {
  slug: 'my-a', title: 'テスト', titleReading: '', artist: '', credit: '', year: null, source: 'user',
  cover: { from: '#000', to: '#fff', glyph: 'テ' }, youtubeId: null, offsetMs: 0,
  lines: [{ tokens: [{ r: '{桜|さくら}', w: 'u_sakura' }, { r: 'が' }], zh: '櫻花', grammar: [], startMs: null }],
};
const sakura = { id: 'u_sakura', lemma: '桜', reading: 'さくら', meaning: '櫻花', pos: '名詞', jlpt: 'N4' as const, usage: '', examples: [] };

test('user songs join the catalog with their own dictionary entries', () => {
  const lib = saveUserSong(emptyLibrary(), mySong, { u_sakura: sakura });
  const c = buildCatalog(bundled, lib);
  assert.equal(c.songs.length, bundled.songs.length + 1);
  assert.ok(c.isUserSong('my-a'));
  assert.equal(c.getStats('my-a').distribution.N4, 1);
  assert.equal(c.words.u_sakura.lemma, '桜');
});

test('deleting a user song drops dictionary entries nothing else uses', () => {
  const lib = deleteUserSong(saveUserSong(emptyLibrary(), mySong, { u_sakura: sakura }), 'my-a');
  assert.equal(lib.songs.length, 0);
  assert.deepEqual(lib.words, {});
});

test('synced timings apply to bundled songs too', () => {
  const lib = setTiming(emptyLibrary(), 'haru', { youtubeId: 'abcdefghijk', offsetMs: 300, starts: [1000, 5000, null] });
  const song = buildCatalog(bundled, lib).getSong('haru')!;
  assert.equal(song.youtubeId, 'abcdefghijk');
  assert.equal(song.lines[1].startMs, 5000);
  assert.equal(song.lines[2].startMs, null);
});

test('broken stored library falls back safely', () => {
  assert.deepEqual(normalizeLibrary(null), emptyLibrary());
  assert.equal(normalizeLibrary({ songs: [{ nope: 1 }, mySong] }).songs.length, 1);
});

test('line text syntax round-trips tokens and grammar', () => {
  const line = bundled.songs[0].lines[6];
  assert.deepEqual(textToTokens(tokensToText(line.tokens)), line.tokens);
  assert.deepEqual(textToGrammar(grammarToText(line.grammar)), line.grammar);
  assert.deepEqual(textToTokens('{運命|さだめ}:unmei! なんて'), [{ r: '{運命|さだめ}', w: 'unmei', ateji: true }, { r: 'なんて' }]);
});

test('YouTube links of every common shape give the video id', () => {
  for (const u of [
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10',
    'https://youtu.be/dQw4w9WgXcQ?si=x',
    'youtube.com/shorts/dQw4w9WgXcQ',
    'https://music.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
    'dQw4w9WgXcQ',
  ])
    assert.equal(parseYouTubeId(u), 'dQw4w9WgXcQ', u);
  assert.equal(parseYouTubeId('https://example.com/watch?v=dQw4w9WgXcQ'), null);
});

test('the sung line follows the playback time, with offset', () => {
  const starts = [1000, null, 4000, 9000];
  assert.equal(currentLine(starts, 0, 500), -1);
  assert.equal(currentLine(starts, 0, 3999), 0);
  assert.equal(currentLine(starts, 0, 4000), 2);
  assert.equal(currentLine(starts, 500, 4200), 0);
  assert.equal(lineEnd(starts, 0), 4000);
  assert.equal(lineEnd(starts, 3), undefined);
  assert.equal(formatTime(83450), '01:23.5');
});
