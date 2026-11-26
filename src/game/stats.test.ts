import { describe, expect, it } from 'vitest';
import {
  emptyGlyphStats,
  loadGlyphStats,
  mergeMistakes,
  totalMisses,
  weakGlyphs,
} from './stats';

describe('glyph stats', () => {
  it('starts empty and never shares nested maps', () => {
    const first = emptyGlyphStats();
    const second = emptyGlyphStats();

    first.hangul['가'] = 1;

    expect(loadGlyphStats()).toEqual({
      hangul: {},
      hiragana: {},
      katakana: {},
    });
    expect(second.hangul).toEqual({});
  });

  it('accumulates misses per mode without touching other modes', () => {
    let stats = emptyGlyphStats();
    stats = mergeMistakes(stats, 'hangul', { 가: 2, 나: 1 });
    stats = mergeMistakes(stats, 'hangul', { 가: 1 });
    stats = mergeMistakes(stats, 'hiragana', { あ: 4 });

    expect(stats.hangul).toEqual({ 가: 3, 나: 1 });
    expect(stats.hiragana).toEqual({ あ: 4 });
    expect(stats.katakana).toEqual({});
    expect(totalMisses(stats, 'hangul')).toBe(4);
  });

  it('ignores non-positive counts', () => {
    const stats = mergeMistakes(emptyGlyphStats(), 'hangul', {
      가: 0,
      나: -2,
      다: 1,
    });

    expect(stats.hangul).toEqual({ 다: 1 });
  });

  it('ranks the weakest glyphs by miss count', () => {
    let stats = emptyGlyphStats();
    stats = mergeMistakes(stats, 'hangul', { 가: 3, 나: 1, 다: 2 });

    expect(weakGlyphs(stats, 'hangul').map((row) => row.unit)).toEqual([
      '가',
      '다',
      '나',
    ]);
    expect(weakGlyphs(stats, 'hangul', 2)).toHaveLength(2);
    expect(weakGlyphs(stats, 'katakana')).toEqual([]);
  });
});
