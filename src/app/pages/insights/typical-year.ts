import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatPercent } from '../../core/format';
import { MarketData } from '../../data/market-data';
import { annualizedReturn } from '../../domain/annualized-return';
import { Scenario } from '../../scenario/scenario';
import { HistogramChart } from '../../scenario/histogram-chart';
import { createScenario, percentOf } from './insight-numbers';

@Component({
  selector: 'app-typical-year',
  imports: [HistogramChart, RouterLink],
  templateUrl: './typical-year.html',
  styleUrl: './insight.scss',
})
export class TypicalYear {
  private readonly marketData = inject(MarketData);
  protected readonly oneYear = createScenario(0, 1000, 0, 1);

  /** The median return, rounded like in the text. */
  protected readonly typicalReturn = computed(
    () => Math.round((this.oneYear.outcome()?.summary.median ?? 0) * 1000) / 1000,
  );

  /** The yearly growth of an investment from the first until the last month of the data. */
  protected readonly longTermGrowth = computed(() => {
    const samples = this.marketData.dataSet(this.oneYear.settings())?.monthlySamples;
    const first = samples?.[0];
    const last = samples?.at(-1);
    if (!first || !last) return '';
    return formatPercent(
      annualizedReturn([{ date: first.date, amount: first.value }], last.value, last.date),
    );
  });

  protected median(scenario: Scenario): string {
    return percentOf(scenario, ({ summary }) => summary.median, 1);
  }
}
