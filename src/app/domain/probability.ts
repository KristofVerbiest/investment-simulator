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
 * @param runs At least one run, sorted from the lowest to the highest end value.
 */
export function answerProbability(
  runs: readonly SimulationRun[],
  question: ProbabilityQuestion,
): ProbabilityAnswer {
  const index = findRun(runs, question);
  if (index === -1) return { probability: 0 };

  const { endValue, annualizedReturn } = runs[index];
  return {
    probability:
      question.given === 'probability' ? question.value : (runs.length - index) / runs.length,
    balance: endValue,
    annualizedReturn,
  };
}

/** The index of the worst run that is still good enough, or -1 if there is none. */
function findRun(runs: readonly SimulationRun[], { given, value }: ProbabilityQuestion): number {
  switch (given) {
    case 'probability': {
      const index = Math.floor(runs.length * (1 - value) + ROUNDING_TOLERANCE);
      return Math.min(Math.max(index, 0), runs.length - 1);
    }
    case 'balance':
      return runs.findIndex((run) => run.endValue >= value);
    case 'annualizedReturn':
      return runs.findIndex((run) => run.annualizedReturn >= value);
  }
}
