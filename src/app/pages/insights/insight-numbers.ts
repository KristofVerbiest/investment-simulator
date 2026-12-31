import { inject } from '@angular/core';
import { formatMoney, formatPercent, formatYears } from '../../core/format';
import { MarketData } from '../../data/market-data';
import { percentile, shareAtLeast } from '../../domain/statistics';
import { Outcome, Scenario } from '../../scenario/scenario';

/*
 * The numbers that several insights mention. All numbers in the texts are calculated, so they stay
 * correct when the data is updated. The conclusions themselves are written by hand!
 */

/** A scenario with dividends. Only call this while a component is being created. */
export function createScenario(
  colorSlot: number,
  startSavings: number,
  monthlySavings: number,
  horizonYears: number,
  afterInflation = false,
): Scenario {
  return new Scenario(
    { withDividends: true, afterInflation, startSavings, monthlySavings, horizonYears },
    colorSlot,
    inject(MarketData),
  );
}

export function percentOf(
  scenario: Scenario,
  select: (outcome: Outcome) => number,
  decimals = 0,
): string {
  const outcome = scenario.outcome();
  return outcome ? formatPercent(select(outcome), decimals) : '';
}

export function horizon(scenario: Scenario): string {
  return formatYears(scenario.settings().horizonYears);
}

export function medianBalance(scenario: Scenario): string {
  const runs = scenario.outcome()?.runsByEndValue;
  return runs ? formatMoney(percentile(runs, 50).endValue) : '';
}

/** The range of the final balances, without the lowest 10% and the highest 10%. */
export function usualBalances(scenario: Scenario): string {
  const runs = scenario.outcome()?.runsByEndValue;
  if (!runs) return '';
  const balanceAt = (share: number) => formatMoney(runs[Math.floor(runs.length * share)].endValue);
  return `${balanceAt(0.1)} to ${balanceAt(0.9)}`;
}

export function chanceOfLoss(scenario: Scenario): string {
  return percentOf(scenario, ({ returns }) => 1 - shareAtLeast(returns, 0));
}

/** How many periods that don't overlap fit in the data. */
export function separatePeriods(scenario: Scenario): number {
  const starts = scenario.outcome()?.runs.length ?? 0;
  // The first period can start in the first month, and the next one where the previous one ended.
  return Math.ceil(starts / (scenario.settings().horizonYears * 12));
}
