import { Component } from '@angular/core';
import { formatMoney } from '../../core/format';
import { totalInvestment } from '../../domain/simulation';
import { percentile } from '../../domain/statistics';
import { Scenario } from '../../scenario/scenario';
import { BalanceChart } from '../../scenario/balance-chart';
import { createScenario, medianBalance } from './insight-numbers';

@Component({
  selector: 'app-small-amounts',
  imports: [BalanceChart],
  templateUrl: './small-amounts.html',
  styleUrl: './insight.scss',
})
export class SmallAmounts {
  protected readonly lumpSum = createScenario(0, 10_000, 0, 30, true);
  protected readonly monthly = createScenario(1, 0, 100, 30, true);
  protected readonly plans = [this.lumpSum, this.monthly, createScenario(2, 0, 200, 30, true)];
  protected readonly planNames = ['$10,000 at the start', '$100 a month', '$200 a month'];
  /** What the names don't mention. */
  protected readonly planDetails = ['$0 a month', '$0 at the start', '$0 at the start'];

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
