import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatNumber, formatPercent } from '../../core/format';
import { MarketData } from '../../data/market-data';
import { annualizedReturn } from '../../domain/annualized-return';
import { percentile } from '../../domain/statistics';
import { BalanceChart } from '../../scenario/balance-chart';
import { Scenario } from '../../scenario/scenario';
import { createScenario, medianBalance } from './insight-numbers';

@Component({
  selector: 'app-high-return',
  imports: [BalanceChart, RouterLink],
  templateUrl: './high-return.html',
  styleUrl: './insight.scss',
})
export class HighReturn {
  private readonly marketData = inject(MarketData);
  protected readonly beforeInflation = createScenario(0, 10_000, 0, 30);
  protected readonly afterInflation = createScenario(1, 10_000, 0, 30, true);
  protected readonly scenarios = [this.beforeInflation, this.afterInflation];
  /** The same investment for a shorter time, up to the one in the chart. */
  protected readonly growthByHorizon = [
    ...[10, 20].map((years) => ({
      years,
      scenarios: [createScenario(0, 10_000, 0, years), createScenario(1, 10_000, 0, years, true)],
    })),
    { years: 30, scenarios: this.scenarios },
  ];

  protected readonly growth = computed(() => this.longTermGrowth(this.beforeInflation));
  protected readonly growthAfterInflation = computed(() =>
    this.longTermGrowth(this.afterInflation),
  );
  protected readonly yearsToDouble = computed(() =>
    Math.round(Math.log(2) / Math.log(1 + this.growth())),
  );

  protected readonly percent = formatPercent;
  protected readonly medianBalance = medianBalance;

  /** How many times the invested amount the typical final balance is. */
  protected timesInvested(scenario: Scenario): string {
    const runs = scenario.outcome()?.runsByEndValue;
    if (!runs) return '';
    const times = percentile(runs, 50).endValue / scenario.settings().startSavings;
    return `${formatNumber(times, 1)} times as much`;
  }

  /** The yearly growth of an investment from the first until the last month of the data. */
  private longTermGrowth(scenario: Scenario): number {
    const samples = this.marketData.dataSet(scenario.settings())?.monthlySamples;
    const first = samples?.[0];
    const last = samples?.at(-1);
    if (!first || !last) return NaN;
    return annualizedReturn([{ date: first.date, amount: first.value }], last.value, last.date);
  }
}
