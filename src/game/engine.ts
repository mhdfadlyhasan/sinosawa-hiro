import { config } from '../config';
import {
  buildQuestion,
  getScriptPack,
  normalizeAnswer,
} from '../scripts';
import type { ScriptId } from '../scripts';
import type { FeedbackKind, GameState, MissedQuestion, RunRecord } from './types';

function makeRunId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function recordMistake(
  state: GameState,
): Pick<GameState, 'mistakes' | 'missed' | 'mistakeRecorded'> {
  if (state.mistakeRecorded) {
    return {
      mistakes: state.mistakes,
      missed: state.missed,
      mistakeRecorded: true,
    };
  }

  const mistakes = { ...state.mistakes };

  for (const unit of state.current.units) {
    mistakes[unit] = (mistakes[unit] ?? 0) + 1;
  }

  const missed: MissedQuestion = {
    prompt: state.current.prompt,
    answer: state.current.answer,
    units: [...state.current.units],
  };

  return {
    mistakes,
    missed: [...state.missed, missed],
    mistakeRecorded: true,
  };
}

export function createRun(
  mode: ScriptId,
  now: number,
  glyphWeights: Record<string, number> = {},
  random: () => number = Math.random,
): GameState {
  const level = config.startingLevel;
  const current = buildQuestion(
    getScriptPack(mode),
    level,
    '',
    random,
    glyphWeights,
  );

  return {
    runId: makeRunId(),
    mode,
    phase: 'playing',
    level,
    hearts: config.maxHearts,
    glyphWeights: { ...glyphWeights },
    score: 0,
    cleanStreak: 0,
    cleanCount: 0,
    correctCount: 0,
    answeredCount: 0,
    mistakes: {},
    missed: [],
    current,
    input: '',
    firstAttempt: true,
    wrongAttempts: 0,
    mistakeRecorded: false,
    feedback: null,
    locked: false,
    levelUpAt: null,
    startedAt: now,
    questionStartedAt: now,
    questionNumber: 1,
    now,
    result: null,
  };
}

export function updateInput(state: GameState, input: string): GameState {
  if (state.phase !== 'playing' || state.locked) {
    return state;
  }

  return {
    ...state,
    input,
    feedback: state.feedback?.kind === 'wrong' ? null : state.feedback,
  };
}

export function finishRun(state: GameState, now: number): GameState {
  if (state.phase === 'finished') {
    return state;
  }

  const result: RunRecord = {
    id: state.runId,
    mode: state.mode,
    score: state.score,
    correct: state.correctCount,
    answered: state.answeredCount,
    cleanCount: state.cleanCount,
    elapsedMs: Math.max(0, now - state.startedAt),
    endedAt: new Date(now).toISOString(),
    levelReached: state.level,
  };

  return {
    ...state,
    phase: 'finished',
    locked: true,
    feedback: null,
    now,
    result,
  };
}

function failQuestion(
  state: GameState,
  now: number,
  kind: Extract<FeedbackKind, 'skip' | 'limit' | 'timeout'>,
  answer?: string,
): GameState {
  const mistake = recordMistake(state);
  const hearts = Math.max(0, state.hearts - 1);
  const failed: GameState = {
    ...state,
    ...mistake,
    hearts,
    cleanStreak: 0,
    answeredCount: state.answeredCount + 1,
    firstAttempt: false,
    input: '',
    locked: true,
    feedback: { kind, answer, at: now },
    now,
  };

  return hearts > 0 ? failed : finishRun(failed, now);
}

function timeoutRun(state: GameState, now: number): GameState {
  return failQuestion(state, now, 'timeout', state.current.answer);
}

function combinedWeights(state: GameState): Record<string, number> {
  if (Object.keys(state.mistakes).length === 0) {
    return state.glyphWeights;
  }

  const combined = { ...state.glyphWeights };

  for (const [unit, count] of Object.entries(state.mistakes)) {
    combined[unit] = (combined[unit] ?? 0) + count;
  }

  return combined;
}

function nextQuestion(state: GameState, now: number): GameState {
  if (
    config.runTimeLimitMs > 0 &&
    now - state.startedAt >= config.runTimeLimitMs
  ) {
    return finishRun(state, now);
  }

  const current = buildQuestion(
    getScriptPack(state.mode),
    state.level,
    state.current.prompt,
    Math.random,
    combinedWeights(state),
  );

  return {
    ...state,
    current,
    input: '',
    firstAttempt: true,
    wrongAttempts: 0,
    mistakeRecorded: false,
    feedback: null,
    locked: false,
    questionStartedAt: now,
    questionNumber: state.questionNumber + 1,
    now,
  };
}

export function tick(state: GameState, now: number): GameState {
  if (state.phase !== 'playing') {
    return state;
  }

  if (
    config.runTimeLimitMs > 0 &&
    now - state.startedAt >= config.runTimeLimitMs
  ) {
    return finishRun(state, now);
  }

  if (state.locked) {
    const feedbackKind = state.feedback?.kind;
    const feedbackDelay =
      feedbackKind === 'skip' ||
      feedbackKind === 'limit' ||
      feedbackKind === 'timeout'
        ? config.skipRevealMs
        : config.feedbackDelayMs;

    if (state.feedback && now - state.feedback.at >= feedbackDelay) {
      return nextQuestion(state, now);
    }

    return { ...state, now };
  }

  if (now - state.questionStartedAt >= config.questionTimeLimitMs) {
    return timeoutRun(state, now);
  }

  return { ...state, now };
}

export function submitAnswer(state: GameState, now: number): GameState {
  if (state.phase !== 'playing' || state.locked) {
    return state;
  }

  if (now - state.questionStartedAt >= config.questionTimeLimitMs) {
    return timeoutRun(state, now);
  }

  const normalized = normalizeAnswer(state.input);

  if (!normalized) {
    return state;
  }

  if (!state.current.accepted.includes(normalized)) {
    const mistake = recordMistake(state);
    const wrongAttempts = state.wrongAttempts + 1;

    if (wrongAttempts >= config.maxWrongAttempts) {
      return failQuestion(
        { ...state, wrongAttempts },
        now,
        'limit',
        state.current.answer,
      );
    }

    return {
      ...state,
      ...mistake,
      wrongAttempts,
      firstAttempt: false,
      input: '',
      locked: false,
      feedback: { kind: 'wrong', at: now },
      now,
    };
  }

  const wasFirstAttempt = state.firstAttempt;
  const points = wasFirstAttempt
    ? config.cleanPoints
    : config.correctedPoints;
  let cleanStreak = state.cleanStreak + 1;
  let level = state.level;
  let levelUpAt = state.levelUpAt;

  if (cleanStreak >= config.cleanStreakForLevelUp) {
    if (level < config.maxSyllables) {
      level += 1;
      levelUpAt = now;
    }

    cleanStreak = 0;
  }

  return {
    ...state,
    score: state.score + points,
    correctCount: state.correctCount + 1,
    answeredCount: state.answeredCount + 1,
    cleanCount: state.cleanCount + (wasFirstAttempt ? 1 : 0),
    cleanStreak,
    level,
    levelUpAt,
    input: '',
    locked: true,
    feedback: { kind: 'correct', points, at: now },
    now,
  };
}

export function skipQuestion(state: GameState, now: number): GameState {
  if (state.phase !== 'playing' || state.locked) {
    return state;
  }

  if (now - state.questionStartedAt >= config.questionTimeLimitMs) {
    return timeoutRun(state, now);
  }

  if (now - state.questionStartedAt < config.skipUnlockMs) {
    return state;
  }

  return failQuestion(state, now, 'skip', state.current.answer);
}

export function endRun(state: GameState, now: number): GameState {
  return finishRun(state, now);
}
