import { useState } from 'react';
import type { CSSProperties } from 'react';
import { SCRIPT_LIST } from '../scripts';
import type { ScriptId } from '../scripts';
import { glyphRows, totalMisses, totalSeen } from '../game/stats';
import type { GlyphOrder, GlyphStats } from '../game/stats';

interface GlyphStatsPanelProps {
  stats: GlyphStats;
  onReset: (mode: ScriptId) => void;
}

export function GlyphStatsPanel({ stats, onReset }: GlyphStatsPanelProps) {
  const [selectedMode, setSelectedMode] = useState<ScriptId>('hangul');
  const [order, setOrder] = useState<GlyphOrder>('weak');
  const selectedPack = SCRIPT_LIST.find((pack) => pack.id === selectedMode);
  const rows = glyphRows(stats, selectedMode, order);
  const seen = totalSeen(stats, selectedMode);
  const misses = totalMisses(stats, selectedMode);
  const accuracy = seen > 0 ? Math.round(((seen - misses) / seen) * 100) : 0;
  const maxMisses = Math.max(1, ...rows.map((row) => row.misses));

  function handleReset() {
    if (seen === 0) {
      return;
    }

    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Reset ${selectedPack?.label ?? ''} glyph stats?`)
    ) {
      return;
    }

    onReset(selectedMode);
  }

  return (
    <section className="panel glyph-stats">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Weak spots</p>
          <h2>Glyph stats</h2>
        </div>
        <p className="panel-note">
          {seen > 0
            ? `${seen} prompt${seen === 1 ? '' : 's'} seen · ${accuracy}% clean.`
            : 'Prompts lean toward the glyphs you miss most.'}
        </p>
      </div>

      <div className="tabs-row">
        <div className="tabs" role="tablist" aria-label="Glyph stats script">
          {SCRIPT_LIST.map((pack) => (
            <button
              key={pack.id}
              type="button"
              role="tab"
              aria-selected={pack.id === selectedMode}
              className={`tab ${pack.id === selectedMode ? 'is-active' : ''}`}
              style={{ '--accent': pack.accent } as CSSProperties}
              onClick={() => setSelectedMode(pack.id)}
            >
              <span>{pack.label}</span>
              <span
                className="tab-native"
                lang={pack.id === 'hangul' ? 'ko' : 'ja'}
              >
                {pack.nativeLabel}
              </span>
            </button>
          ))}
        </div>

        <div className="stats-controls">
          <div className="order-toggle" role="group" aria-label="Sort glyphs">
            <button
              type="button"
              className={order === 'weak' ? 'is-active' : ''}
              aria-pressed={order === 'weak'}
              onClick={() => setOrder('weak')}
            >
              Weakest
            </button>
            <button
              type="button"
              className={order === 'strong' ? 'is-active' : ''}
              aria-pressed={order === 'strong'}
              onClick={() => setOrder('strong')}
            >
              Strongest
            </button>
          </div>
          <button
            type="button"
            className="stats-reset"
            onClick={handleReset}
            disabled={seen === 0}
          >
            Reset
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="empty-state">
          <span
            className="empty-glyph"
            lang={selectedMode === 'hangul' ? 'ko' : 'ja'}
          >
            {selectedPack?.sample}
          </span>
          <p>No {selectedPack?.label} stats yet. Play a run to build them.</p>
        </div>
      ) : (
        <ul className="weak-glyph-list">
          {rows.map((row) => (
            <li key={row.unit} className="weak-glyph-row">
              <span
                className="weak-glyph"
                lang={selectedMode === 'hangul' ? 'ko' : 'ja'}
              >
                {row.unit}
              </span>
              <span className="weak-glyph-romaji">
                {selectedPack?.variants(row.unit)[0] ?? row.unit}
              </span>
              <span className="weak-glyph-bar" aria-hidden="true">
                <span
                  style={{
                    width: `${
                      order === 'weak'
                        ? (row.misses / maxMisses) * 100
                        : row.accuracy * 100
                    }%`,
                  }}
                />
              </span>
              <span className="weak-glyph-count">
                {row.misses} miss{row.misses === 1 ? '' : 'es'} ·{' '}
                {Math.round(row.accuracy * 100)}%
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
