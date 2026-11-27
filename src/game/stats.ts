import { SCRIPT_LIST } from '../scripts';
import type { ScriptId } from '../scripts';

const STORAGE_KEY = 'sinosawa-hiro:glyph-stats:v2';
const LEGACY_STORAGE_KEY = 'sinosawa-hiro:glyph-stats:v1';

export interface GlyphStat {
  seen: number;
  misses: number;
}

export type ModeStats = Record<string, GlyphStat>;
export type GlyphStats = Record<ScriptId, ModeStats>;

export type GlyphOrder = 'weak' | 'strong';

export interface GlyphRow {
  unit: string;
  seen: number;
  misses: number;
  accuracy: number;
}

export function emptyGlyphStats(): GlyphStats {
  return { hangul: {}, hiragana: {}, katakana: {} };
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function normalizeStat(value: unknown): GlyphStat | null {
  if (isCount(value)) {
    return { seen: value, misses: value };
  }

  if (!value || typeof value !== 'object') {
    return null;
  }

  const record = value as Record<string, unknown>;

  if (!isCount(record.seen) || !isCount(record.misses)) {
    return null;
  }

  return {
    seen: Math.max(record.seen, record.misses),
    misses: record.misses,
  };
}

function normalizeModeStats(value: unknown): ModeStats {
  const stats: ModeStats = {};

  if (!value || typeof value !== 'object') {
    return stats;
  }

  for (const [unit, stat] of Object.entries(value as Record<string, unknown>)) {
    const normalized = normalizeStat(stat);

    if (normalized) {
      stats[unit] = normalized;
    }
  }

  return stats;
}

export function loadGlyphStats(): GlyphStats {
  const stats = emptyGlyphStats();

  if (typeof window === 'undefined') {
    return stats;
  }

  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);

    if (!raw) {
      return stats;
    }

    const parsed: unknown = JSON.parse(raw);

    if (!parsed || typeof parsed !== 'object') {
      return stats;
    }

    const source = parsed as Record<string, unknown>;

    for (const pack of SCRIPT_LIST) {
      stats[pack.id] = normalizeModeStats(source[pack.id]);
    }
  } catch {
    return emptyGlyphStats();
  }

  return stats;
}

function persist(stats: GlyphStats): GlyphStats {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch {
      return stats;
    }
  }

  return stats;
}

export function mergeRunStats(
  stats: GlyphStats,
  mode: ScriptId,
  seen: Record<string, number>,
  misses: Record<string, number>,
): GlyphStats {
  const modeStats: ModeStats = { ...stats[mode] };
  const units = new Set([...Object.keys(seen), ...Object.keys(misses)]);

  for (const unit of units) {
    const previous = modeStats[unit] ?? { seen: 0, misses: 0 };
    const nextMisses = previous.misses + (misses[unit] ?? 0);
    const nextSeen = previous.seen + (seen[unit] ?? 0);

    modeStats[unit] = {
      seen: Math.max(nextSeen, nextMisses),
      misses: nextMisses,
    };
  }

  return persist({ ...stats, [mode]: modeStats });
}

export function resetGlyphStats(
  stats: GlyphStats,
  mode: ScriptId,
): GlyphStats {
  return persist({ ...stats, [mode]: {} });
}

export function glyphWeights(
  stats: GlyphStats,
  mode: ScriptId,
): Record<string, number> {
  const weights: Record<string, number> = {};

  for (const [unit, stat] of Object.entries(stats[mode])) {
    weights[unit] = stat.misses;
  }

  return weights;
}

function accuracyOf(stat: GlyphStat): number {
  if (stat.seen <= 0) {
    return 0;
  }

  return Math.max(0, Math.min(1, (stat.seen - stat.misses) / stat.seen));
}

export function glyphRows(
  stats: GlyphStats,
  mode: ScriptId,
  order: GlyphOrder = 'weak',
  limit = 8,
): GlyphRow[] {
  const rows = Object.entries(stats[mode])
    .filter(([, stat]) => stat.seen > 0)
    .map(([unit, stat]) => ({
      unit,
      seen: stat.seen,
      misses: stat.misses,
      accuracy: accuracyOf(stat),
    }));

  rows.sort((a, b) => {
    if (order === 'strong') {
      return (
        b.accuracy - a.accuracy ||
        a.misses - b.misses ||
        b.seen - a.seen ||
        a.unit.localeCompare(b.unit)
      );
    }

    return (
      b.misses - a.misses ||
      a.accuracy - b.accuracy ||
      b.seen - a.seen ||
      a.unit.localeCompare(b.unit)
    );
  });

  return rows.slice(0, limit);
}

export function totalSeen(stats: GlyphStats, mode: ScriptId): number {
  return Object.values(stats[mode]).reduce((sum, stat) => sum + stat.seen, 0);
}

export function totalMisses(stats: GlyphStats, mode: ScriptId): number {
  return Object.values(stats[mode]).reduce((sum, stat) => sum + stat.misses, 0);
}
