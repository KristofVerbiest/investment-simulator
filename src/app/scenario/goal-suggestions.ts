import { totalInvestment } from '../domain/simulation';
import { summarize } from '../domain/statistics';
import { resultsOf, Scenario } from './scenario';

const MAX_SUGGESTIONS = 3;
const ROUND_NUMBERS = [1, 1.5, 2, 3, 4, 5, 6, 8, 10];

/** Round amounts that at least one of the scenarios can reach, from low to high. */
export function suggestAmounts(scenarios: readonly Scenario[]): number[] {
  const amounts = scenarios.flatMap((scenario) => {
    const outcome = scenario.outcome();
    if (!outcome) return [];
    // The median is 0 when a plan usually runs out of money. Getting back the investment is then a
    // more useful goal.
    const { median } = summarize(resultsOf(outcome, 'balance'));
    return [median >= 1 ? median : totalInvestment(scenario.settings())];
  });
  if (amounts.length === 0) return [];
  const highest = Math.max(...amounts);
  const candidates = [Math.min(...amounts), highest, 1.5 * highest, 2 * highest, 3 * highest];
  const rounded = candidates.map(roundAmount).filter((amount) => amount >= 1);
  return [...new Set(rounded)].slice(0, MAX_SUGGESTIONS);
}

/** 1,870 → 2,000 */
function roundAmount(amount: number): number {
  if (amount < 1) return 0;
  const power = 10 ** Math.floor(Math.log10(amount));
  const distanceTo = (candidate: number) => Math.abs(candidate * power - amount);
  return (
    ROUND_NUMBERS.reduce((best, candidate) =>
      distanceTo(candidate) < distanceTo(best) ? candidate : best,
    ) * power
  );
}
