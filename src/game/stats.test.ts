import { describe, expect, it } from 'vitest';
import {
  emptyGlyphStats,
  glyphRows,
  glyphWeights,
  loadGlyphStats,
  mergeRunStats,
  resetGlyphStats,
  totalMisses,
  totalSeen,
} from './stats';

function sampleStats() {
  let stats = emptyGlyphStats();
  stats = mergeRunStats(
    stats,
    'hangul',
    { 가: 3, 나: 1, 다: 2 },
    { 가: 2, 다: 1 },
  );
  return stats;
}

describe('glyph stats', () => {
  it('starts empty and never shares nested maps', () => {
    const first = emptyGlyphStats();
    const second = emptyGlyphStats();

    first.hangul['가'] = { seen: 1, misses: 1 };

    expect(loadGlyphStats()).toEqual({
      hangul: {},
      hiragana: {},
      katakana: {},
    });
    expect(second.hangul).toEqual({});
  });

  it('accumulates seen and misses per mode', () => {
    let stats = emptyGlyphStats();
    stats = mergeRunStats(stats, 'hangul', { 가: 2, 나: 1 }, { 가: 1 });
    stats = mergeRunStats(stats, 'hangul', { 가: 1 }, { 가: 1 });
    stats = mergeRunStats(stats, 'hiragana', { あ: 1 }, {});

    expect(stats.hangul).toEqual({
      가: { seen: 3, misses: 2 },
      나: { seen: 1, misses: 0 },
    });
    expect(stats.hiragana).toEqual({ あ: { seen: 1, misses: 0 } });
    expect(stats.katakana).toEqual({});
    expect(totalSeen(stats, 'hangul')).toBe(4);
    expect(totalMisses(stats, 'hangul')).toBe(2);
  });

  it('never records fewer appearances than misses', () => {
    const stats = mergeRunStats(emptyGlyphStats(), 'hangul', {}, { 가: 2 });

    expect(stats.hangul['가']).toEqual({ seen: 2, misses: 2 });
  });

  it('ranks weakest and strongest glyphs', () => {
    const stats = sampleStats();

    expect(glyphRows(stats, 'hangul', 'weak').map((row) => row.unit)).toEqual([
      '가',
      '다',
      '나',
    ]);
    expect(glyphRows(stats, 'hangul', 'strong').map((row) => row.unit)).toEqual(
      ['나', '다', '가'],
    );
    expect(glyphRows(stats, 'katakana')).toEqual([]);
  });

  it('exposes miss counts as weights and can reset a mode', () => {
    const stats = sampleStats();

    expect(glyphWeights(stats, 'hangul')).toEqual({ 가: 2, 나: 0, 다: 1 });

    const reset = resetGlyphStats(stats, 'hangul');
    expect(reset.hangul).toEqual({});
  });
});
