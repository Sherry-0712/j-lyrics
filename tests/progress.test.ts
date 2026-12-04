import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LocalProgressRepository } from '../lib/progress/repository';
import {
  emptyProgress, familiarityOf, isFavorite, isLearned, learnedCount, markSeen, normalizeProgress,
  setFamiliarity, toggleFavorite, toggleLearned,
} from '../lib/progress/state';

test('favourites toggle on and off without touching other kinds', () => {
  let s = toggleFavorite(emptyProgress(), 'words', 'yume');
  assert.ok(isFavorite(s, 'words', 'yume'));
  assert.ok(!isFavorite(s, 'grammar', 'yume'));
  s = toggleFavorite(s, 'words', 'yume');
  assert.ok(!isFavorite(s, 'words', 'yume'));
});

test('learned lines count per song', () => {
  let s = toggleLearned(emptyProgress(), 'haru', 0, 1);
  s = toggleLearned(s, 'haru', 2, 2);
  s = toggleLearned(s, 'furusato', 0, 3);
  assert.equal(learnedCount(s, 'haru', 6), 2);
  s = toggleLearned(s, 'haru', 0);
  assert.ok(!isLearned(s, 'haru', 0));
});

test('seen and familiar are tracked separately', () => {
  let s = markSeen(emptyProgress(), 'kimi', 10);
  assert.equal(s.seenWords.kimi, 10);
  assert.equal(familiarityOf(s, 'kimi'), 0);
  assert.equal(markSeen(s, 'kimi', 99).seenWords.kimi, 10, 'first time is kept');
  s = setFamiliarity(s, 'kimi', 2);
  assert.equal(familiarityOf(s, 'kimi'), 2);
});

test('broken stored data falls back safely', () => {
  assert.deepEqual(normalizeProgress('nope'), emptyProgress());
  const s = normalizeProgress({ favorites: { words: ['a', 3] }, familiarity: { a: 2, b: 7 }, learnedLines: { 'x:1': 'y' } });
  assert.deepEqual(s.favorites.words, ['a']);
  assert.deepEqual(s.familiarity, { a: 2 });
  assert.deepEqual(s.learnedLines, {});
});

test('local repository round-trips and survives a throwing storage', async () => {
  const mem = new Map<string, string>();
  const repo = new LocalProgressRepository({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) });
  await repo.save(toggleFavorite(emptyProgress(), 'songs', 'haru'));
  assert.ok(isFavorite(await repo.load(), 'songs', 'haru'));
  const broken = new LocalProgressRepository({ getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); } });
  await broken.save(emptyProgress());
  assert.deepEqual(await broken.load(), emptyProgress());
});
