import { Component } from '@angular/core';
import { formatMoney, formatPercent, formatWholeYears, formatYears } from '../../core/format';
import { chanceOfRunningOut, monthsUntilEmpty } from '../../domain/simulation';
import { Scenario } from '../../scenario/scenario';
import { SPREAD } from '../../scenario/spread';
import { BalanceChart } from '../../scenario/balance-chart';
import { createScenario, percentOf, separatePeriods } from './insight-numbers';

@Component({
  selector: 'app-living-off-savings',
  imports: [BalanceChart],
  templateUrl: './living-off-savings.html',
  styleUrl: './insight.scss',
})
export class LivingOffSavings {
  /** Taking out 3%, 4%, 5% and 6% of the starting amount per year, in constant purchasing power. */
  protected readonly withdrawals = [300, 400, 500, 600].map((amount, colorSlot) =>
    createScenario(colorSlot, 120_000, -amount, 30, true),
  );

  protected readonly withdrawalNames = this.withdrawals.map(
    (scenario) => `${this.monthlyWithdrawal(scenario)} a month`,
  );

  protected readonly separatePeriods = separatePeriods;

  protected monthlyWithdrawal(scenario: Scenario): string {
    return formatMoney(-scenario.settings().monthlySavings);
  }

  /** What is taken out per year, as a percentage of the starting amount. */
  protected yearlyWithdrawal(scenario: Scenario): string {
    const { startSavings, monthlySavings } = scenario.settings();
    return formatPercent((-monthlySavings * 12) / startSavings, 0);
  }

  protected chanceOfRunningOut(scenario: Scenario): string {
    return percentOf(scenario, ({ runs }) => chanceOfRunningOut(runs), 1);
  }

  /** How long there was enough money in bad times. */
  protected lasted(scenario: Scenario): string {
    const runs = scenario.outcome()?.runs;
    if (!runs) return '';
    const months = monthsUntilEmpty(runs, SPREAD[0].percentile);
    return months === undefined
      ? `all ${formatYears(scenario.settings().horizonYears)}`
      : formatWholeYears(months);
  }

  /** The starting years of the periods in which the money ran out: 1929–1930 and 1965–1969. */
  protected yearsOfRunningOut(scenario: Scenario): string {
    const ranges: { from: number; to: number }[] = [];
    for (const { ranOutAfter, beginDate } of scenario.outcome()?.runs ?? []) {
      if (ranOutAfter === undefined) continue;
      const year = new Date(beginDate).getUTCFullYear();
      const last = ranges.at(-1);
      if (last && year <= last.to + 1) last.to = year;
      else ranges.push({ from: year, to: year });
    }
    return new Intl.ListFormat('en-US').format(
      ranges.map(({ from, to }) => (from === to ? `${from}` : `${from}–${to}`)),
    );
  }
}
