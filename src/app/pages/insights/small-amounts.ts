import { Component } from '@angular/core';
import { formatMoney } from '../../core/format';
import { totalInvestment } from '../../domain/simulation';
import { percentile } from '../../domain/statistics';
import { Scenario } from '../../scenario/scenario';
import { BalanceChart } from '../../scenario/balance-chart';
import { amount, createScenario, medianBalance } from './insight-numbers';

@Component({
  selector: 'app-small-amounts',
  imports: [BalanceChart],
  templateUrl: './small-amounts.html',
  styleUrl: './insight.scss',
})
export class SmallAmounts {
  /** A starting amount and monthly savings, to calculate which amounts are worth the same. */
  protected readonly lumpSum = createScenario(0, 10_000, 0, 30, true);
  protected readonly monthly = createScenario(1, 0, 100, 30, true);
  protected readonly shortLumpSum = createScenario(0, 10_000, 0, 10, true);
  protected readonly shortMonthly = createScenario(1, 0, 100, 10, true);

  /** A plan, followed by the same plan with one of the two amounts doubled. */
  protected readonly doubledSavings = [
    createScenario(0, 10_000, 200, 30, true),
    createScenario(1, 20_000, 200, 30, true),
    createScenario(2, 10_000, 400, 30, true),
  ];
  protected readonly doubledSavingsNames = [
    'Reference',
    'Double starting amount',
    'Double monthly amount',
  ];

  protected readonly amount = amount;
  protected readonly medianBalance = medianBalance;

  protected invested(scenario: Scenario): string {
    return formatMoney(totalInvestment(scenario.settings()));
  }

  /**
   * The monthly amount that typically leads to the same final balance as a lump sum. The balance of
   * monthly savings is proportional to the amount, so one scenario is enough to calculate it.
   */
  protected equalMonthlyAmount(lumpSum: Scenario, monthly: Scenario): string {
    const runs = lumpSum.outcome()?.runs;
    const others = monthly.outcome()?.runs;
    if (!runs || !others) return '';
    const ratios = runs
      .map(({ endValue }, index) => endValue / others[index].endValue)
      .sort((a, b) => a - b);
    return formatMoney(percentile(ratios, 50) * monthly.settings().monthlySavings);
  }
}
