import { MS_PER_DAY } from './sample';

/** Money that is added to a portfolio on a given day, or taken out of it if the amount is negative. */
export interface CashFlow {
  readonly date: number;
  readonly amount: number;
}

const DAYS_PER_YEAR = 365;
const PRECISION = 1e-12;
const MAX_ITERATIONS = 200;

/**
 * The fixed yearly interest rate at which the cash flows would have grown to `endValue` on
 * `endDate` (0.05 means 5%). This is also known as the money-weighted return.
 *
 * There is no formula for this when there are several cash flows, so the rate is searched for with
 * Newton's method. The answer is known to lie between `low` and `high`; whenever Newton's method
 * jumps out of that range, the range is halved instead. That makes the search always converge.
 *
 * All deposits must come before the first withdrawal; otherwise, several rates could be correct.
 *
 * Returns NaN if no money was invested.
 */
export function annualizedReturn(
  cashFlows: readonly CashFlow[],
  endValue: number,
  endDate: number,
): number {
  const flows = cashFlows
    .filter(({ amount }) => amount !== 0)
    .map(({ date, amount }) => ({ amount, years: (endDate - date) / MS_PER_DAY / DAYS_PER_YEAR }));
  if (!flows.some(({ amount, years }) => amount > 0 && years > 0)) return NaN;

  /** Value of the cash flows on the end date for a yearly growth factor, and its derivative. */
  const evaluate = (growth: number) => {
    let value = 0;
    let slope = 0;
    for (const { amount, years } of flows) {
      const grown = amount * Math.pow(growth, years);
      value += grown;
      slope += (grown * years) / growth;
    }
    return { value, slope };
  };

  let low = 0;
  let high = 2;
  while (evaluate(high).value < endValue) high *= 2;

  let growth = 1.05;
  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const { value, slope } = evaluate(growth);
    if (value > endValue) high = growth;
    else low = growth;

    const newton = growth - (value - endValue) / slope;
    const next = newton > low && newton < high ? newton : (low + high) / 2;
    if (Math.abs(next - growth) < PRECISION) return next - 1;
    growth = next;
  }
  return growth - 1;
}
