import { haveDifferentTiming, highestShare, Scenario } from './scenario';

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

describe('haveDifferentTiming', () => {
  const plan = (startSavings: number, monthlySavings: number, horizonYears: number) =>
    ({ settings: () => ({ startSavings, monthlySavings, horizonYears }) }) as unknown as Scenario;

  it('recognizes plans that invest another part of the money later', () => {
    expect(haveDifferentTiming([plan(1200, 0, 1), plan(0, 100, 1)])).toBe(true);
    expect(haveDifferentTiming([plan(0, 100, 1), plan(1000, 100, 1)])).toBe(true);
  });

  it('accepts other amounts and horizons', () => {
    expect(haveDifferentTiming([plan(1200, 0, 1), plan(500, 0, 9)])).toBe(false);
    expect(haveDifferentTiming([plan(0, 100, 1), plan(0, 70, 30)])).toBe(false);
    expect(haveDifferentTiming([])).toBe(false);
  });

  it('ignores plans with withdrawals', () => {
    expect(haveDifferentTiming([plan(0, 100, 1), plan(1200, -10, 1)])).toBe(false);
  });
});
