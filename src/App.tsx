import { useEffect, useRef, useState } from 'react';
import { config } from './config';
import { getScriptPack } from './scripts';
import type { ScriptId } from './scripts';
import { addRecord, loadRecords } from './game/storage';
import {
  loadGlyphStats,
  mergeRunStats,
  resetGlyphStats,
  type GlyphStats,
} from './game/stats';
import type { RunRecord } from './game/types';
import { useGame } from './game/useGame';
import { GameScreen } from './components/GameScreen';
import { ResultScreen } from './components/ResultScreen';
import { StartScreen } from './components/StartScreen';

export default function App() {
  const game = useGame();
  const [records, setRecords] = useState<RunRecord[]>(() => loadRecords());
  const [glyphStats, setGlyphStats] = useState<GlyphStats>(() =>
    loadGlyphStats(),
  );
  const savedRunId = useRef<string | null>(null);

  const result = game.state?.result;
  const runSeen = game.state?.seen;
  const runMistakes = game.state?.mistakes;

  useEffect(() => {
    if (!result || result.answered === 0) {
      return;
    }

    if (savedRunId.current === result.id) {
      return;
    }

    savedRunId.current = result.id;
    setRecords(addRecord(result, config.leaderboardSize));
    setGlyphStats(
      mergeRunStats(
        loadGlyphStats(),
        result.mode,
        runSeen ?? {},
        runMistakes ?? {},
      ),
    );
  }, [result, runSeen, runMistakes]);

  function start(mode: ScriptId) {
    game.start(mode);
  }

  function resetStats(mode: ScriptId) {
    setGlyphStats(resetGlyphStats(loadGlyphStats(), mode));
  }

  if (game.state?.phase === 'finished' && game.state.result) {
    return (
      <ResultScreen
        state={game.state}
        onReplay={() => game.start(game.state!.mode)}
        onChangeMode={() => {
          game.reset();
        }}
      />
    );
  }

  if (game.state?.phase === 'playing') {
    return (
      <GameScreen
        state={game.state}
        pack={getScriptPack(game.state.mode)}
        onSubmit={game.submit}
        onEnd={game.end}
        onInput={game.setInput}
      />
    );
  }

  return (
    <StartScreen
      records={records}
      glyphStats={glyphStats}
      onResetStats={resetStats}
      onStart={start}
    />
  );
}
