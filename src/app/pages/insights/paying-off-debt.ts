import { Component, computed, signal } from '@angular/core';
import { formatPercent } from '../../core/format';
import { shareAtLeast } from '../../domain/statistics';
import { Scenario } from '../../scenario/scenario';
import { HistogramChart } from '../../scenario/histogram-chart';
import { createScenario, percentOf, separatePeriods } from './insight-numbers';

@Component({
  selector: 'app-paying-off-debt',
  imports: [HistogramChart],
  templateUrl: './paying-off-debt.html',
  styleUrl: './insight.scss',
})
export class PayingOffDebt {
  protected readonly twentyYears = createScenario(2, 1000, 0, 20);

  /** The interest that the investment is compared to; changes with a click in the chart. */
  protected readonly debtInterest = signal(0.04);
  protected readonly debtHeading = computed(
    () => `Investing for 20 years, compared to ${formatPercent(this.debtInterest(), 0)} interest`,
  );
  protected readonly debtHint = computed(
    () =>
      `Investing returned at least ${formatPercent(this.debtInterest(), 0)} a year in ` +
      `${this.chanceOfAtLeast(this.twentyYears, this.debtInterest())} of the simulations. ` +
      'Click in the chart to try another interest rate.',
  );

  protected readonly separatePeriods = separatePeriods;

  protected chanceOfAtLeast(scenario: Scenario, annualizedReturn: number): string {
    return percentOf(scenario, ({ returns }) => shareAtLeast(returns, annualizedReturn));
  }
}
