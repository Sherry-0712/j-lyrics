import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lineSurface, parseRuby, sungReading, surface } from '../lib/ruby';

test('parses kanji with readings and kana between them', () => {
  assert.deepEqual(parseRuby('{帰|かえ}り{道|みち}'), [
    { base: '帰', rt: 'かえ' },
    { base: 'り' },
    { base: '道', rt: 'みち' },
  ]);
});

test('plain kana and katakana pass through unchanged', () => {
  assert.deepEqual(parseRuby('メロディー'), [{ base: 'メロディー' }]);
  assert.equal(surface('メロディー'), 'メロディー');
});

test('surface keeps the original writing; sung reading is all kana', () => {
  assert.equal(surface('{運命|さだめ}'), '運命');
  assert.equal(sungReading('{運命|さだめ}'), 'さだめ');
  assert.equal(sungReading('{言|い}えなかった'), 'いえなかった');
});

test('line surface joins tokens and keeps phrase spaces', () => {
  assert.equal(lineSurface([{ r: '{春|はる}' }, { r: 'が' }, { sp: true }, { r: 'どこ' }]), '春が　どこ');
});
