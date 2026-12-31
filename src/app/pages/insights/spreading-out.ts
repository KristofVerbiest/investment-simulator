import { Component, computed, inject } from '@angular/core';
import { MarketData } from '../../data/market-data';
import { chanceOfMore, simulate, SimulationRun, totalInvestment } from '../../domain/simulation';
import { highestBalance, Scenario } from '../../scenario/scenario';
import { HistogramChart } from '../../scenario/histogram-chart';
import {
  chanceOfLoss,
  createScenario,
  medianBalance,
  percentOf,
  usualBalances,
} from './insight-numbers';

@Component({
  selector: 'app-spreading-out',
  imports: [HistogramChart],
  templateUrl: './spreading-out.html',
  styleUrl: './insight.scss',
})
export class SpreadingOut {
  private readonly marketData = inject(MarketData);
  protected readonly allAtOnce = createScenario(0, 60_000, 0, 5);
  protected readonly gradually = createScenario(1, 0, 1000, 5);
  protected readonly timings = [this.allAtOnce, this.gradually];
  protected readonly timingHighestBalance = computed(() => highestBalance(this.timings));

  /** The gradual investment, if the money that is still waiting earns 4% interest. */
  protected readonly graduallyWithInterest = computed(() => {
    const settings = this.gradually.settings();
    const samples = this.marketData.dataSet(settings)?.monthlySamples;
    return samples && simulate(samples, { ...settings, waitingInterest: 0.04 });
  });

  protected readonly chanceOfLoss = chanceOfLoss;
  protected readonly medianBalance = medianBalance;
  protected readonly usualBalances = usualBalances;

  /** How often the scenario had a higher final balance than the other runs. */
  protected chanceOfMore(scenario: Scenario, otherRuns?: readonly SimulationRun[]): string {
    if (!otherRuns) return '';
    return percentOf(scenario, ({ runs }) => chanceOfMore(runs, otherRuns));
  }

  /** How often more than this part (0-1) of the invested money was lost. */
  protected chanceOfLosingMoreThan(scenario: Scenario, part: number): string {
    const minimum = totalInvestment(scenario.settings()) * (1 - part);
    return percentOf(
      scenario,
      ({ runs }) => runs.filter(({ endValue }) => endValue < minimum).length / runs.length,
      1,
    );
  }
}
