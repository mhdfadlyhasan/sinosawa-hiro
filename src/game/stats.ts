import { SCRIPT_LIST } from '../scripts';
import type { ScriptId } from '../scripts';

const STORAGE_KEY = 'sinosawa-hiro:glyph-stats:v1';

export type GlyphStats = Record<ScriptId, Record<string, number>>;

export interface WeakGlyph {
  unit: string;
  misses: number;
}

export function emptyGlyphStats(): GlyphStats {
  return { hangul: {}, hiragana: {}, katakana: {} };
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isCountMap(value: unknown): value is Record<string, number> {
  if (!value || typeof value !== 'object') {
    return false;
  }

  return Object.values(value as Record<string, unknown>).every(isCount);
}

export function loadGlyphStats(): GlyphStats {
  const stats = emptyGlyphStats();

  if (typeof window === 'undefined') {
    return stats;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return stats;
    }

    const parsed: unknown = JSON.parse(raw);

    if (!parsed || typeof parsed !== 'object') {
      return stats;
    }

    const source = parsed as Record<string, unknown>;

    for (const pack of SCRIPT_LIST) {
      const modeStats = source[pack.id];

      if (isCountMap(modeStats)) {
        stats[pack.id] = { ...modeStats };
      }
    }
  } catch {
    return emptyGlyphStats();
  }

  return stats;
}

export function mergeMistakes(
  stats: GlyphStats,
  mode: ScriptId,
  mistakes: Record<string, number>,
): GlyphStats {
  const modeStats = { ...stats[mode] };

  for (const [unit, count] of Object.entries(mistakes)) {
    if (count <= 0) {
      continue;
    }

    modeStats[unit] = (modeStats[unit] ?? 0) + count;
  }

  const next: GlyphStats = { ...stats, [mode]: modeStats };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      return next;
    }
  }

  return next;
}

export function weakGlyphs(
  stats: GlyphStats,
  mode: ScriptId,
  limit = 8,
): WeakGlyph[] {
  return Object.entries(stats[mode])
    .filter(([, misses]) => misses > 0)
    .map(([unit, misses]) => ({ unit, misses }))
    .sort((a, b) => b.misses - a.misses || a.unit.localeCompare(b.unit))
    .slice(0, limit);
}

export function totalMisses(stats: GlyphStats, mode: ScriptId): number {
  return Object.values(stats[mode]).reduce((sum, misses) => sum + misses, 0);
}
