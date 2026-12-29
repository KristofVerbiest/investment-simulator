import { SimulationRun } from './simulation';

/** Probabilities and returns are fractions: 0.05 means 5%. */
export type ProbabilityQuestion =
  | { readonly given: 'probability'; readonly value: number }
  | { readonly given: 'balance'; readonly value: number }
  | { readonly given: 'annualizedReturn'; readonly value: number };

/**
 * "With this probability, the final balance is at least … and the annualized return is at least …".
 * The outcomes are undefined if no simulation ever did that well.
 */
export interface ProbabilityAnswer {
  readonly probability: number;
  readonly balance?: number;
  readonly annualizedReturn?: number;
}

/** Absorbs floating-point errors: 5 * (1 - 0.8) is slightly less than 1. */
const ROUNDING_TOLERANCE = 1e-9;

/**
 * Given one of the three values, looks up the other two in the simulation results.
 *
 * Balances and returns are ranked separately: the periods don't all have the same number of days, so
 * the run with the higher balance doesn't always have the higher return.
 *
 * @param runs At least one run, sorted from the lowest to the highest end value.
 */
export function answerProbability(
  runs: readonly SimulationRun[],
  { given, value }: ProbabilityQuestion,
): ProbabilityAnswer {
  const balances = runs.map((run) => run.endValue);
  const returns = runs.map((run) => run.annualizedReturn).sort((a, b) => a - b);
  const count = runs.length;

  /** The rank of the worst result that is still good enough, or -1 if there is none. */
  let rank: number;
  switch (given) {
    case 'probability':
      rank = Math.min(Math.floor(count * (1 - value) + ROUNDING_TOLERANCE), count - 1);
      break;
    case 'balance':
      rank = balances.findIndex((balance) => balance >= value);
      break;
    case 'annualizedReturn':
      rank = returns.findIndex((annualizedReturn) => annualizedReturn >= value);
      break;
  }
  if (rank === -1) return { probability: 0 };

  return {
    probability: given === 'probability' ? value : (count - rank) / count,
    balance: balances[rank],
    annualizedReturn: returns[rank],
  };
}
