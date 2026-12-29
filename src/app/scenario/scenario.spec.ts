import { highestShare, Scenario } from './scenario';

const scenarioWith = (returns: number, ...counts: number[]) =>
  ({
    outcome: () => ({
      returns: Array(returns).fill(0),
      histogram: counts.map((count) => ({ count })),
    }),
  }) as unknown as Scenario;

describe('highestShare', () => {
  it('finds the most common return, relative to the number of simulations', () => {
    expect(highestShare([scenarioWith(10, 4, 6), scenarioWith(100, 10, 30, 60, 0)])).toBe(0.6);
    expect(highestShare([scenarioWith(10, 2, 3, 5), scenarioWith(100, 40, 30, 30)])).toBe(0.5);
  });

  it('is 0 without scenarios', () => {
    expect(highestShare([])).toBe(0);
  });
});
