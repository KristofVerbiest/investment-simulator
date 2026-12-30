import { haveDifferentTiming, highestBalance, Scenario } from './scenario';

describe('highestBalance', () => {
  it('is the highest final balance of all scenarios', () => {
    const withBalances = (...balances: number[]) =>
      ({
        outcome: () => ({ runsByEndValue: balances.map((endValue) => ({ endValue })) }),
      }) as unknown as Scenario;
    expect(highestBalance([withBalances(1000, 5000), withBalances(100, 250)])).toBe(5000);
    expect(highestBalance([])).toBe(0);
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
