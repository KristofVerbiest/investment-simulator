import { annualizedReturn, CashFlow } from './annualized-return';
import { MS_PER_DAY } from './sample';

const YEAR = 365 * MS_PER_DAY;

describe('annualizedReturn', () => {
  it('handles a single investment', () => {
    expect(annualizedReturn([{ date: 0, amount: 100 }], 121, 2 * YEAR)).toBeCloseTo(0.1, 10);
  });

  it('handles losses', () => {
    expect(annualizedReturn([{ date: 0, amount: 100 }], 1, YEAR)).toBeCloseTo(-0.99, 10);
  });

  it.each([-0.3, -0.05, 0, 0.0988, 0.3, 1.5])(
    'recovers a rate of %d after 40 years of saving',
    (rate) => {
      const end = 40 * YEAR;
      const cashFlows: CashFlow[] = Array.from({ length: 481 }, (_, month) => ({
        date: (month * YEAR) / 12,
        amount: month === 0 ? 1000 : 100,
      }));
      const endValue = cashFlows.reduce(
        (sum, { date, amount }) => sum + amount * Math.pow(1 + rate, (end - date) / YEAR),
        0,
      );
      expect(annualizedReturn(cashFlows, endValue, end)).toBeCloseTo(rate, 9);
    },
  );

  it.each([-0.3, -0.05, 0, 0.0988, 0.3])(
    'recovers a rate of %d after 20 years of withdrawals',
    (rate) => {
      const end = 20 * YEAR;
      const valueAtEnd = ({ date, amount }: CashFlow) =>
        amount * Math.pow(1 + rate, (end - date) / YEAR);
      const withdrawals: CashFlow[] = Array.from({ length: 240 }, (_, month) => ({
        date: ((month + 1) * YEAR) / 12,
        amount: -100,
      }));
      const withdrawn = -withdrawals.reduce((sum, flow) => sum + valueAtEnd(flow), 0);
      // Exactly enough for all withdrawals, or something left at the end.
      for (const endValue of [0, 5000]) {
        const amount = (withdrawn + endValue) / Math.pow(1 + rate, 20);
        const cashFlows = [{ date: 0, amount }, ...withdrawals];
        expect(annualizedReturn(cashFlows, endValue, end)).toBeCloseTo(rate, 9);
      }
    },
  );

  it('is undefined when nothing was invested', () => {
    expect(annualizedReturn([{ date: 0, amount: 0 }], 0, YEAR)).toBeNaN();
  });
});
