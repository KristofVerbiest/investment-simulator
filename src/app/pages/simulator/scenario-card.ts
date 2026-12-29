import { Component, computed, inject, input, model } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { formatMonth, formatNumber, formatPercent } from '../../core/format';
import { Theme } from '../../core/theme';
import { shareAtLeast } from '../../domain/statistics';
import { BalanceChart } from '../../scenario/balance-chart';
import { HistogramChart } from '../../scenario/histogram-chart';
import { ReturnRange, Scenario } from '../../scenario/scenario';

/** The results of one scenario. */
@Component({
  selector: 'app-scenario-card',
  imports: [BalanceChart, HistogramChart, MatTabsModule],
  templateUrl: './scenario-card.html',
  styleUrl: './scenario-card.scss',
})
export class ScenarioCard {
  readonly scenario = input.required<Scenario>();
  readonly returnRange = input.required<ReturnRange>();
  readonly returnThreshold = model.required<number>();

  private readonly theme = inject(Theme);

  protected readonly color = computed(
    () => this.theme.chartPalette().series[this.scenario().colorSlot],
  );

  protected readonly period = computed(() => {
    const runs = this.scenario().outcome()?.runs ?? [];
    if (runs.length === 0) return '';
    const [first, last] = [runs[0], runs[runs.length - 1]].map((run) => formatMonth(run.beginDate));
    return `Based on ${formatNumber(runs.length)} simulations, starting every month from ${first} to ${last}.`;
  });

  protected readonly figures = computed(() => {
    const outcome = this.scenario().outcome();
    if (!outcome) return [];
    const { median, standardDeviation, min } = outcome.summary;
    return [
      { label: 'Median return per year', value: formatPercent(median) },
      { label: 'Spread (standard deviation)', value: formatPercent(standardDeviation) },
      { label: 'Chance of a loss', value: formatPercent(1 - shareAtLeast(outcome.returns, 0)) },
      { label: 'Worst return per year', value: formatPercent(min) },
    ];
  });
}
