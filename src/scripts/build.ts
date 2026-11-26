import type { Question, ScriptPack } from './types';
import { normalizeAnswer } from './types';

const MAX_ACCEPTED_VARIANTS = 256;
const MAX_WEIGHT_BONUS = 10;

function unitWeight(unit: string, weights: Record<string, number>): number {
  return 1 + Math.min(weights[unit] ?? 0, MAX_WEIGHT_BONUS);
}

function pickWeightedIndex(
  items: string[],
  weights: Record<string, number>,
  random: () => number,
): number {
  const total = items.reduce(
    (sum, item) => sum + unitWeight(item, weights),
    0,
  );
  let roll = random() * total;

  for (let index = 0; index < items.length; index += 1) {
    roll -= unitWeight(items[index], weights);

    if (roll < 0) {
      return index;
    }
  }

  return items.length - 1;
}

export function buildQuestion(
  pack: ScriptPack,
  level: number,
  previousPrompt = '',
  random: () => number = Math.random,
  weights: Record<string, number> = {},
): Question {
  const tokenCount = Math.max(1, Math.floor(level));
  const tierCount = Math.min(tokenCount, pack.tiers.length);
  const pool = pack.tiers.slice(0, tierCount).flat();

  let units: string[] = [];

  for (let attempt = 0; attempt < 30; attempt += 1) {
    const available = [...pool];
    units = Array.from({ length: tokenCount }, () => {
      const index = pickWeightedIndex(available, weights, random);
      const [unit] = available.splice(index, 1);
      return unit ?? pool[0];
    });

    if (units.join('') !== previousPrompt) {
      break;
    }
  }

  const variantLists = units.map((unit) => {
    const variants = pack.variants(unit);
    return variants.length > 0 ? variants : [unit];
  });

  let combinations = [''];

  for (const variants of variantLists) {
    const next: string[] = [];

    for (const prefix of combinations) {
      for (const variant of variants) {
        next.push(prefix + variant);

        if (next.length >= MAX_ACCEPTED_VARIANTS) {
          break;
        }
      }

      if (next.length >= MAX_ACCEPTED_VARIANTS) {
        break;
      }
    }

    combinations = next;
  }

  const answer = variantLists.map((variants) => variants[0]).join('');
  const accepted = new Set<string>(combinations.map(normalizeAnswer));
  accepted.add(normalizeAnswer(answer));

  return {
    prompt: units.join(''),
    answer,
    accepted: [...accepted],
    units,
    mode: pack.id,
  };
}
