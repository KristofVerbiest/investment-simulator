import { readFileSync } from 'node:fs';
import { firstSampleOfEachMonth, MS_PER_DAY, parseSamples } from './sample';
import {
  balancePercentiles,
  chanceOfMore,
  chanceOfRunningOut,
  monthsUntilEmpty,
  simulate,
  SimulationRun,
  totalInvestment,
} from './simulation';

const samples = parseSamples(
  'date,value\n' +
    Array.from({ length: 15 }, (_, i) => {
      const month = new Date(Date.UTC(2000, i, 1)).toISOString().slice(0, 10);
      return `${month},${i % 2 === 0 ? 100 : 200}`;
    }).join('\n'),
);

describe('simulate', () => {
  it('starts a run in every month that has enough data after it', () => {
    const runs = simulate(samples, { startSavings: 100, monthlySavings: 0, horizonYears: 1 });
    expect(runs.map(({ beginDate }) => beginDate)).toEqual(samples.slice(0, 3).map((s) => s.date));
    expect(runs[0].endDate).toBe(samples[12].date);
  });

  it('applies the price change first and then adds the monthly savings', () => {
    const [run] = simulate(samples, { startSavings: 100, monthlySavings: 10, horizonYears: 1 });
    expect([...run.balances.slice(0, 4)]).toEqual([100, 210, 115, 240]);
    expect(run.balances).toHaveLength(13);
  });

  it('takes money out when the monthly savings are negative', () => {
    const [run] = simulate(samples, { startSavings: 1000, monthlySavings: -10, horizonYears: 1 });
    expect([...run.balances.slice(0, 4)]).toEqual([1000, 1990, 985, 1960]);
    expect(run.ranOutAfter).toBeUndefined();
  });

  it('stops the withdrawals when there is nothing left', () => {
    const flat = samples.map(({ date }) => ({ date, value: 100 }));
    const [run] = simulate(flat, { startSavings: 250, monthlySavings: -100, horizonYears: 1 });
    expect([...run.balances.slice(0, 5)]).toEqual([250, 150, 50, 0, 0]);
    expect(run.endValue).toBe(0);
    expect(run.ranOutAfter).toBe(3);
    // Everything that was invested has been taken out.
    expect(run.annualizedReturn).toBeCloseTo(0, 9);
  });

  it("doesn't run out when the last withdrawal takes exactly what is left", () => {
    const flat = samples.map(({ date }) => ({ date, value: 100 }));
    const [run] = simulate(flat, { startSavings: 1200, monthlySavings: -100, horizonYears: 1 });
    expect(run.endValue).toBe(0);
    expect(run.ranOutAfter).toBeUndefined();
  });

  it('spreads the interest on the waiting money over the remaining deposits', () => {
    const flat = samples.map(({ date }) => ({ date, value: 100 }));
    const [run] = simulate(flat, {
      startSavings: 0,
      monthlySavings: 100,
      horizonYears: 1,
      waitingInterest: 0.12,
    });
    let waiting = 1200;
    let invested = 0;
    for (let month = 1; month <= 12; month++) {
      waiting *= 1.01;
      const deposit = waiting / (13 - month);
      waiting -= deposit;
      invested += deposit;
      expect(run.balances[month]).toBeCloseTo(invested, 9);
    }
  });

  it('has no runs when the horizon is longer than the available data', () => {
    expect(simulate(samples, { startSavings: 1, monthlySavings: 0, horizonYears: 2 })).toEqual([]);
  });

  it.each([1, 10, 20, 40])(
    'matches the exact formula for a lump sum of %d years',
    (horizonYears) => {
      const monthly = firstSampleOfEachMonth(
        parseSamples(readFileSync('public/data/sp500.csv', 'utf8')),
      );
      const runs = simulate(monthly, { startSavings: 1000, monthlySavings: 0, horizonYears });
      expect(runs.length).toBeGreaterThan(0);
      for (const { beginDate, endDate, endValue, annualizedReturn } of runs) {
        const years = (endDate - beginDate) / MS_PER_DAY / 365;
        expect(annualizedReturn).toBeCloseTo(Math.pow(endValue / 1000, 1 / years) - 1, 9);
      }
    },
  );
});

describe('totalInvestment', () => {
  it('adds the monthly savings to the start savings', () => {
    expect(totalInvestment({ startSavings: 500, monthlySavings: 10, horizonYears: 2 })).toBe(740);
  });

  it("doesn't subtract withdrawals", () => {
    expect(totalInvestment({ startSavings: 500, monthlySavings: -10, horizonYears: 2 })).toBe(500);
  });
});

describe('chanceOfMore', () => {
  const runsWith = (...endValues: number[]) =>
    endValues.map((endValue) => ({ endValue }) as SimulationRun);

  it('compares the runs that started in the same month', () => {
    expect(chanceOfMore(runsWith(1, 5, 3, 9), runsWith(2, 4, 3, 1))).toBe(0.5);
    expect(chanceOfMore(runsWith(2, 4, 3, 1), runsWith(1, 5, 3, 9))).toBe(0.25);
  });

  it('ignores rounding errors', () => {
    expect(chanceOfMore(runsWith(0.1 + 0.2), runsWith(0.3))).toBe(0);
  });
});

describe('chanceOfRunningOut', () => {
  it('counts the runs without enough money for all withdrawals', () => {
    const runs = [5, undefined, undefined, undefined].map(
      (ranOutAfter) => ({ ranOutAfter }) as SimulationRun,
    );
    expect(chanceOfRunningOut(runs)).toBe(0.25);
  });
});

describe('monthsUntilEmpty', () => {
  it('is the month in which that percentile of the balances becomes 0', () => {
    const runs = simulate(samples, { startSavings: 500, monthlySavings: -150, horizonYears: 1 });
    for (const percentage of [0, 50, 90]) {
      const [balances] = balancePercentiles(runs, [percentage]);
      const month = balances.indexOf(0);
      expect(monthsUntilEmpty(runs, percentage)).toBe(month === -1 ? undefined : month);
    }
  });

  it('is undefined when fewer runs have run out of money', () => {
    const runs = [undefined, 20, undefined, 7].map(
      (ranOutAfter) => ({ ranOutAfter }) as SimulationRun,
    );
    expect(monthsUntilEmpty(runs, 10)).toBe(7);
    expect(monthsUntilEmpty(runs, 25)).toBe(20);
    expect(monthsUntilEmpty(runs, 50)).toBeUndefined();
  });
});

describe('balancePercentiles', () => {
  it('ranks the balances for every month', () => {
    const runs = simulate(samples, { startSavings: 100, monthlySavings: 0, horizonYears: 1 });
    const [low, high] = balancePercentiles(runs, [0, 90]);
    expect([low[0], low[1]]).toEqual([100, 50]);
    expect([high[0], high[1]]).toEqual([100, 200]);
  });
});
