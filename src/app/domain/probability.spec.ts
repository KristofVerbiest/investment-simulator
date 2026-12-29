import { answerProbability } from './probability';
import { SimulationRun } from './simulation';

const runs = [100, 110, 120, 130].map(
  (endValue) => ({ endValue, annualizedReturn: (endValue - 100) / 100 }) as SimulationRun,
);

describe('answerProbability', () => {
  it('finds the outcome for a probability', () => {
    expect(answerProbability(runs, { given: 'probability', value: 0.5 })).toEqual({
      probability: 0.5,
      balance: 120,
      annualizedReturn: 0.2,
    });
  });

  it('stays within the results for extreme probabilities', () => {
    expect(answerProbability(runs, { given: 'probability', value: 1 }).balance).toBe(100);
    expect(answerProbability(runs, { given: 'probability', value: 0.001 }).balance).toBe(130);
  });

  it('is not affected by floating-point errors', () => {
    const fiveRuns = [...runs, { endValue: 140, annualizedReturn: 0.4 } as SimulationRun];
    expect(answerProbability(fiveRuns, { given: 'probability', value: 0.8 }).balance).toBe(110);
  });

  it('counts all returns that are high enough, even if the balances are in another order', () => {
    const unordered = [
      { endValue: 100, annualizedReturn: 0.02 },
      { endValue: 110, annualizedReturn: 0.01 },
      { endValue: 120, annualizedReturn: 0.03 },
    ] as SimulationRun[];
    expect(answerProbability(unordered, { given: 'annualizedReturn', value: 0.02 })).toEqual({
      probability: 2 / 3,
      balance: 110,
      annualizedReturn: 0.02,
    });
  });

  it('finds the probability of a balance or a return', () => {
    expect(answerProbability(runs, { given: 'balance', value: 105 }).probability).toBe(0.75);
    expect(answerProbability(runs, { given: 'annualizedReturn', value: 0.3 }).probability).toBe(
      0.25,
    );
  });

  it('has no outcome when no simulation did that well', () => {
    expect(answerProbability(runs, { given: 'balance', value: 131 })).toEqual({ probability: 0 });
  });
});
