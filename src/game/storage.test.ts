import { describe, expect, it } from 'vitest';
import { recordsForMode, sortRecords, trimHistory } from './storage';
import type { RunRecord } from './types';

function makeRecord(overrides: Partial<RunRecord> = {}): RunRecord {
  return {
    id: 'run-1',
    mode: 'hangul',
    score: 10,
    correct: 8,
    answered: 10,
    cleanCount: 6,
    elapsedMs: 30000,
    endedAt: '2026-01-01T00:00:00.000Z',
    levelReached: 2,
    ...overrides,
  };
}

describe('run storage', () => {
  it('keeps the newest runs per mode when trimming', () => {
    const records = [
      makeRecord({ id: 'a', endedAt: '2026-01-01T00:00:00.000Z' }),
      makeRecord({ id: 'b', endedAt: '2026-01-02T00:00:00.000Z' }),
      makeRecord({ id: 'c', endedAt: '2026-01-03T00:00:00.000Z' }),
      makeRecord({
        id: 'd',
        mode: 'hiragana',
        endedAt: '2026-01-04T00:00:00.000Z',
      }),
    ];

    const trimmed = trimHistory(records, 2);

    expect(trimmed.map((record) => record.id)).toEqual(['b', 'c', 'd']);
  });

  it('sorts runs by score, then speed, then date', () => {
    const records = [
      makeRecord({ id: 'slow', score: 20, elapsedMs: 40000 }),
      makeRecord({ id: 'fast', score: 20, elapsedMs: 20000 }),
      makeRecord({ id: 'low', score: 5, elapsedMs: 10000 }),
    ];

    expect(sortRecords(records).map((record) => record.id)).toEqual([
      'fast',
      'slow',
      'low',
    ]);
  });

  it('filters records by mode and keeps them ranked', () => {
    const records = [
      makeRecord({ id: 'a', score: 5 }),
      makeRecord({ id: 'b', score: 30 }),
      makeRecord({ id: 'c', mode: 'katakana', score: 50 }),
    ];

    expect(
      recordsForMode(records, 'hangul').map((record) => record.id),
    ).toEqual(['b', 'a']);
    expect(recordsForMode(records, 'katakana')).toHaveLength(1);
  });
});
