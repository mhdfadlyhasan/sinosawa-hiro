import { describe, expect, it } from 'vitest';
import { config } from '../config';
import {
  createRun,
  endRun,
  skipQuestion,
  submitAnswer,
  tick,
  updateInput,
} from './engine';

const NOW = 1_700_000_000_000;

describe('game engine', () => {
  it('scores a first-try answer and advances after feedback', () => {
    let state = createRun('hangul', NOW);
    state = updateInput(state, state.current.answer);
    state = submitAnswer(state, NOW + 1000);

    expect(state.score).toBe(config.cleanPoints);
    expect(state.cleanStreak).toBe(1);
    expect(state.answeredCount).toBe(1);
    expect(state.feedback?.kind).toBe('correct');
    expect(state.locked).toBe(true);

    state = tick(state, NOW + 1000 + config.feedbackDelayMs);

    expect(state.locked).toBe(false);
    expect(state.questionNumber).toBe(2);
    expect(state.input).toBe('');
  });

  it('awards corrected points after a wrong attempt and records one miss', () => {
    let state = createRun('hangul', NOW);
    const units = state.current.units;
    state = updateInput(state, 'definitely-wrong');
    state = submitAnswer(state, NOW + 100);
    state = updateInput(state, state.current.answer);
    state = submitAnswer(state, NOW + 200);

    expect(state.score).toBe(config.correctedPoints);
    expect(state.cleanStreak).toBe(1);
    expect(state.cleanCount).toBe(0);
    expect(state.missed).toHaveLength(1);
    expect(state.mistakes[units[0]]).toBe(1);
  });

  it('keeps the clean streak after a wrong answer is later corrected', () => {
    let state = createRun('hangul', NOW);
    let clock = NOW;

    clock += 1000;
    state = updateInput(state, state.current.answer);
    state = submitAnswer(state, clock);
    expect(state.cleanStreak).toBe(1);

    clock += config.feedbackDelayMs;
    state = tick(state, clock);

    clock += 1000;
    state = updateInput(state, 'wrong');
    state = submitAnswer(state, clock);
    state = updateInput(state, state.current.answer);
    state = submitAnswer(state, clock + 100);

    expect(state.cleanStreak).toBe(2);
    expect(state.cleanCount).toBe(1);
  });

  it('does not double-count repeated wrong attempts on the same prompt', () => {
    let state = createRun('hangul', NOW);
    const units = state.current.units;

    state = updateInput(state, 'nope');
    state = submitAnswer(state, NOW + 100);
    state = updateInput(state, 'still-nope');
    state = submitAnswer(state, NOW + 200);
    state = updateInput(state, state.current.answer);
    state = submitAnswer(state, NOW + 300);

    expect(state.missed).toHaveLength(1);

    for (const unit of units) {
      expect(state.mistakes[unit]).toBe(1);
    }
  });

  it('loses a heart and moves on after three wrong attempts', () => {
    let state = createRun('hangul', NOW);
    const answer = state.current.answer;
    const units = state.current.units;

    for (let attempt = 0; attempt < config.maxWrongAttempts; attempt += 1) {
      state = updateInput(state, 'wrong');
      state = submitAnswer(state, NOW + 100 * (attempt + 1));
    }

    expect(state.feedback?.kind).toBe('limit');
    expect(state.feedback?.answer).toBe(answer);
    expect(state.locked).toBe(true);
    expect(state.phase).toBe('playing');
    expect(state.hearts).toBe(config.maxHearts - 1);
    expect(state.answeredCount).toBe(1);
    expect(state.missed).toHaveLength(1);
    expect(state.mistakes[units[0]]).toBe(1);

    const limitAt = NOW + 100 * config.maxWrongAttempts;
    state = tick(state, limitAt + config.skipRevealMs - 1);
    expect(state.questionNumber).toBe(1);

    state = tick(state, limitAt + config.skipRevealMs);
    expect(state.questionNumber).toBe(2);
    expect(state.locked).toBe(false);
    expect(state.wrongAttempts).toBe(0);
    expect(state.questionStartedAt).toBe(limitAt + config.skipRevealMs);
  });

  it('levels up after a clean streak and uses longer prompts next', () => {
    let state = createRun('hiragana', NOW);
    let clock = NOW;

    for (let index = 0; index < config.cleanStreakForLevelUp; index += 1) {
      clock += 1000;
      state = updateInput(state, state.current.answer);
      state = submitAnswer(state, clock);

      if (index < config.cleanStreakForLevelUp - 1) {
        clock += config.feedbackDelayMs;
        state = tick(state, clock);
      }
    }

    expect(state.score).toBe(
      config.cleanPoints * config.cleanStreakForLevelUp,
    );
    expect(state.level).toBe(config.startingLevel + 1);
    expect(state.cleanStreak).toBe(0);

    clock += config.feedbackDelayMs;
    state = tick(state, clock);

    expect(state.current.units).toHaveLength(config.startingLevel + 1);
  });

  it('resets the clean streak after too many wrong attempts without lowering the level', () => {
    let state = createRun('hangul', NOW);
    let clock = NOW;

    for (let index = 0; index < config.cleanStreakForLevelUp - 1; index += 1) {
      clock += 1000;
      state = updateInput(state, state.current.answer);
      state = submitAnswer(state, clock);
      clock += config.feedbackDelayMs;
      state = tick(state, clock);
    }

    expect(state.cleanStreak).toBe(config.cleanStreakForLevelUp - 1);
    expect(state.level).toBe(config.startingLevel);

    for (let attempt = 0; attempt < config.maxWrongAttempts; attempt += 1) {
      clock += 1000;
      state = updateInput(state, 'wrong');
      state = submitAnswer(state, clock);
    }

    expect(state.cleanStreak).toBe(0);
    expect(state.level).toBe(config.startingLevel);
  });

  it('loses a heart and reveals the answer when the question timer expires', () => {
    let state = createRun('hangul', NOW);
    const units = state.current.units;
    const answer = state.current.answer;

    state = tick(state, NOW + config.questionTimeLimitMs);

    expect(state.phase).toBe('playing');
    expect(state.feedback?.kind).toBe('timeout');
    expect(state.feedback?.answer).toBe(answer);
    expect(state.locked).toBe(true);
    expect(state.hearts).toBe(config.maxHearts - 1);
    expect(state.answeredCount).toBe(1);
    expect(state.mistakes[units[0]]).toBe(1);

    state = tick(state, NOW + config.questionTimeLimitMs + config.skipRevealMs);
    expect(state.questionNumber).toBe(2);
    expect(state.locked).toBe(false);
    expect(state.hearts).toBe(config.maxHearts - 1);
  });

  it('does not double-count a wrong guess when the timer expires', () => {
    let state = createRun('hangul', NOW);
    state = updateInput(state, 'wrong');
    state = submitAnswer(state, NOW + 100);
    state = tick(state, NOW + config.questionTimeLimitMs);

    expect(state.phase).toBe('playing');
    expect(state.missed).toHaveLength(1);
    expect(state.answeredCount).toBe(1);
    expect(state.hearts).toBe(config.maxHearts - 1);
  });

  it('ends the run once all hearts are lost', () => {
    let state = createRun('hangul', NOW);
    let clock = NOW;

    for (let heart = 0; heart < config.maxHearts; heart += 1) {
      clock += config.questionTimeLimitMs;
      state = tick(state, clock);

      if (heart < config.maxHearts - 1) {
        expect(state.phase).toBe('playing');
        clock += config.skipRevealMs;
        state = tick(state, clock);
      }
    }

    expect(state.phase).toBe('finished');
    expect(state.hearts).toBe(0);
    expect(state.result).not.toBeNull();
    expect(state.result?.answered).toBe(config.maxHearts);
  });

  it('blocks skipping until the unlock time', () => {
    let state = createRun('hangul', NOW);

    state = skipQuestion(state, NOW + 1000);
    expect(state.locked).toBe(false);
    expect(state.answeredCount).toBe(0);

    const skippedAt = NOW + config.skipUnlockMs;
    state = skipQuestion(state, skippedAt);
    expect(state.locked).toBe(true);
    expect(state.feedback?.kind).toBe('skip');
    expect(state.feedback?.answer).toBe(state.current.answer);
    expect(state.hearts).toBe(config.maxHearts - 1);
    expect(state.answeredCount).toBe(1);

    state = tick(state, skippedAt + config.skipRevealMs - 1);
    expect(state.locked).toBe(true);
    expect(state.questionNumber).toBe(1);

    state = tick(state, skippedAt + config.skipRevealMs);
    expect(state.locked).toBe(false);
    expect(state.questionNumber).toBe(2);
  });

  it('finishes with a record containing score, time, and date', () => {
    let state = createRun('katakana', NOW);
    state = updateInput(state, state.current.answer);
    state = submitAnswer(state, NOW + 1500);
    state = endRun(state, NOW + 2000);

    expect(state.phase).toBe('finished');
    expect(state.result).not.toBeNull();
    expect(state.result?.mode).toBe('katakana');
    expect(state.result?.score).toBe(config.cleanPoints);
    expect(state.result?.elapsedMs).toBe(2000);
    expect(Number.isNaN(Date.parse(state.result?.endedAt ?? ''))).toBe(false);
  });
});
