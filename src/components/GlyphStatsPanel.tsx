import { useState } from 'react';
import type { CSSProperties } from 'react';
import { SCRIPT_LIST } from '../scripts';
import type { ScriptId } from '../scripts';
import { totalMisses, weakGlyphs } from '../game/stats';
import type { GlyphStats } from '../game/stats';

interface GlyphStatsPanelProps {
  stats: GlyphStats;
}

export function GlyphStatsPanel({ stats }: GlyphStatsPanelProps) {
  const [selectedMode, setSelectedMode] = useState<ScriptId>('hangul');
  const selectedPack = SCRIPT_LIST.find((pack) => pack.id === selectedMode);
  const rows = weakGlyphs(stats, selectedMode);
  const maxMisses = rows[0]?.misses ?? 1;
  const misses = totalMisses(stats, selectedMode);

  return (
    <section className="panel glyph-stats">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Weak spots</p>
          <h2>Glyph stats</h2>
        </div>
        <p className="panel-note">
          {misses > 0
            ? `${misses} miss${misses === 1 ? '' : 'es'} tracked. Prompts lean toward these glyphs.`
            : 'Prompts lean toward the glyphs you miss most.'}
        </p>
      </div>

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

      {rows.length === 0 ? (
        <div className="empty-state">
          <span
            className="empty-glyph"
            lang={selectedMode === 'hangul' ? 'ko' : 'ja'}
          >
            {selectedPack?.sample}
          </span>
          <p>No {selectedPack?.label} misses yet. Keep it clean.</p>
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
                <span style={{ width: `${(row.misses / maxMisses) * 100}%` }} />
              </span>
              <span className="weak-glyph-count">
                {row.misses} miss{row.misses === 1 ? '' : 'es'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
