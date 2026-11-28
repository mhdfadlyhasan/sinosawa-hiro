import { useState } from 'react';
import type { CSSProperties } from 'react';
import { SCRIPT_LIST } from '../scripts';
import type { ScriptId } from '../scripts';
import type { RunRecord } from '../game/types';
import { formatDate, formatDuration } from '../lib/format';

interface ProgressPanelProps {
  records: RunRecord[];
}

type Metric = 'score' | 'accuracy';

const CHART_RUNS = 12;
const RECENT_RUNS = 8;

function accuracyOf(record: RunRecord): number {
  return record.answered === 0 ? 0 : (record.correct / record.answered) * 100;
}

function metricValue(record: RunRecord, metric: Metric): number {
  return metric === 'score' ? record.score : accuracyOf(record);
}

interface ProgressChartProps {
  runs: RunRecord[];
  metric: Metric;
}

function ProgressChart({ runs, metric }: ProgressChartProps) {
  const width = 600;
  const height = 180;
  const padX = 22;
  const padY = 22;
  const values = runs.map((run) => metricValue(run, metric));
  const ceiling = metric === 'score' ? Math.max(1, ...values) : 100;
  const plotWidth = width - padX * 2;
  const plotHeight = height - padY * 2;
  const step = values.length > 1 ? plotWidth / (values.length - 1) : 0;

  const points = values.map((value, index) => {
    const x = values.length > 1 ? padX + index * step : width / 2;
    const ratio = Math.min(Math.max(value, 0), ceiling) / ceiling;
    const y = padY + plotHeight - ratio * plotHeight;

    return { x, y };
  });

  const line = points
    .map(
      (point, index) =>
        `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`,
    )
    .join(' ');
  const baseline = padY + plotHeight;
  const first = points[0];
  const last = points[points.length - 1];
  const area = `${line} L ${last.x.toFixed(1)} ${baseline.toFixed(1)} L ${first.x.toFixed(1)} ${baseline.toFixed(1)} Z`;
  const label = metric === 'score' ? 'Score' : 'Accuracy';

  return (
    <svg
      className="progress-chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`${label} over the last ${runs.length} runs`}
    >
      <title>{`${label} over the last ${runs.length} runs`}</title>
      <line
        className="chart-axis"
        x1={padX}
        y1={baseline}
        x2={width - padX}
        y2={baseline}
      />
      <path className="chart-area" d={area} />
      <path className="chart-line" d={line} vectorEffect="non-scaling-stroke" />
      {points.map((point, index) => (
        <circle
          key={index}
          className="chart-dot"
          cx={point.x}
          cy={point.y}
          r={3.5}
        />
      ))}
      <text className="chart-label" x={padX} y={padY - 8}>
        {metric === 'score' ? ceiling : '100%'}
      </text>
      <text className="chart-label" x={padX} y={baseline + 16}>
        0
      </text>
    </svg>
  );
}

export function ProgressPanel({ records }: ProgressPanelProps) {
  const [selectedMode, setSelectedMode] = useState<ScriptId>('hangul');
  const [metric, setMetric] = useState<Metric>('score');
  const selectedPack = SCRIPT_LIST.find((pack) => pack.id === selectedMode);

  const runs = records
    .filter((record) => record.mode === selectedMode)
    .sort((a, b) => a.endedAt.localeCompare(b.endedAt));
  const chartRuns = runs.slice(-CHART_RUNS);
  const recentRuns = runs.slice(-RECENT_RUNS).reverse();

  const bestScore = runs.reduce((best, run) => Math.max(best, run.score), 0);
  const averageAccuracy =
    runs.length === 0
      ? 0
      : runs.reduce((sum, run) => sum + accuracyOf(run), 0) / runs.length;

  return (
    <section className="panel progress-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Progress</p>
          <h2>Session history</h2>
        </div>
        <p className="panel-note">
          {runs.length > 0
            ? `Your last ${chartRuns.length} ${selectedPack?.label ?? ''} run${
                chartRuns.length === 1 ? '' : 's'
              }, best ${bestScore} pts.`
            : 'Score and accuracy trends build up as you play.'}
        </p>
      </div>

      <div className="tabs-row">
        <div className="tabs" role="tablist" aria-label="History script">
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

        <div className="order-toggle" role="group" aria-label="Chart metric">
          <button
            type="button"
            className={metric === 'score' ? 'is-active' : ''}
            aria-pressed={metric === 'score'}
            onClick={() => setMetric('score')}
          >
            Score
          </button>
          <button
            type="button"
            className={metric === 'accuracy' ? 'is-active' : ''}
            aria-pressed={metric === 'accuracy'}
            onClick={() => setMetric('accuracy')}
          >
            Accuracy
          </button>
        </div>
      </div>

      {runs.length === 0 ? (
        <div className="empty-state">
          <span
            className="empty-glyph"
            lang={selectedMode === 'hangul' ? 'ko' : 'ja'}
          >
            {selectedPack?.sample}
          </span>
          <p>
            No {selectedPack?.label} runs yet. Finish a run to start a trend.
          </p>
        </div>
      ) : (
        <>
          <div className="progress-summary">
            <span>
              <strong>{runs.length}</strong> runs
            </span>
            <span>
              <strong>{bestScore}</strong> best score
            </span>
            <span>
              <strong>{Math.round(averageAccuracy)}%</strong> avg accuracy
            </span>
          </div>

          <ProgressChart runs={chartRuns} metric={metric} />

          <h3 className="history-heading">Recent sessions</h3>
          <ul className="history-list">
            {recentRuns.map((run) => (
              <li key={run.id} className="history-row">
                <span className="history-date">{formatDate(run.endedAt)}</span>
                <span className="history-score">{run.score} pts</span>
                <span className="history-accuracy">
                  {Math.round(accuracyOf(run))}%
                </span>
                <span className="history-time">
                  {formatDuration(run.elapsedMs)}
                </span>
                <span className="history-level">Lv {run.levelReached}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
