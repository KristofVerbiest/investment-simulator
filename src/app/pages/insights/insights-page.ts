import { Component, computed, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { Router } from '@angular/router';
import { formatMoney, formatPercent } from '../../core/format';
import { DataStatus } from '../../data/data-status';
import { MarketData } from '../../data/market-data';
import { annualizedReturn } from '../../domain/annualized-return';
import { simulate, SimulationRun } from '../../domain/simulation';
import { shareAtLeast, summarize } from '../../domain/statistics';
import { HistogramChart } from '../../scenario/histogram-chart';
import { ReturnsChart } from '../../scenario/returns-chart';
import { commonReturnRange, Outcome, Scenario } from '../../scenario/scenario';
import { ScenarioStore } from '../../scenario/scenario-store';

/**
 * Conclusions that can be drawn from the simulations. All numbers in the text are calculated, so
 * they stay correct when the data is updated. The conclusions themselves are written by hand!
 */
@Component({
  selector: 'app-insights-page',
  imports: [DataStatus, HistogramChart, MatButton, MatIcon, ReturnsChart],
  templateUrl: './insights-page.html',
  styleUrl: './insights-page.scss',
})
export class InsightsPage {
  protected readonly marketData = inject(MarketData);
  protected readonly store = inject(ScenarioStore);
  private readonly router = inject(Router);

  protected readonly oneYear = this.createScenario(0, 1000, 0, 1);
  protected readonly tenYears = this.createScenario(1, 1000, 0, 10);
  protected readonly twentyYears = this.createScenario(2, 1000, 0, 20);
  protected readonly horizons = [this.oneYear, this.tenYears, this.twentyYears];

  /** The same investments, but in constant purchasing power. */
  protected readonly oneYearReal = this.createScenario(0, 1000, 0, 1, true);
  protected readonly tenYearsReal = this.createScenario(1, 1000, 0, 10, true);
  protected readonly twentyYearsReal = this.createScenario(2, 1000, 0, 20, true);

  protected readonly allAtOnce = this.createScenario(0, 60_000, 0, 5);
  protected readonly gradually = this.createScenario(1, 0, 1000, 5);
  protected readonly timings = [this.allAtOnce, this.gradually];

  /** The gradual investment, if the money that is still waiting earns 4% interest. */
  protected readonly graduallyWithInterest = computed(() => {
    const settings = this.gradually.settings();
    const samples = this.marketData.dataSet(settings)?.monthlySamples;
    return samples && simulate(samples, { ...settings, waitingInterest: 0.04 });
  });

  protected readonly horizonRange = computed(() => commonReturnRange(this.horizons));
  protected readonly twentyYearRange = computed(() => commonReturnRange([this.twentyYears]));
  protected readonly timingRange = computed(() => commonReturnRange(this.timings));

  /** Statistics of the final balances of the scenarios that are compared in dollars. */
  private readonly balanceSummaries = computed(
    () =>
      new Map(
        this.timings.flatMap((scenario) => {
          const runs = scenario.outcome()?.runs;
          return runs ? [[scenario, summarize(runs.map((run) => run.endValue))] as const] : [];
        }),
      ),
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
    return this.percentOf(scenario, ({ summary }) => summary.median, 1);
  }

  protected medianBalance(scenario: Scenario): string {
    const summary = this.balanceSummaries().get(scenario);
    return summary ? formatMoney(summary.median) : '';
  }

  protected balanceSpread(scenario: Scenario): string {
    const summary = this.balanceSummaries().get(scenario);
    return summary ? formatMoney(summary.standardDeviation) : '';
  }

  /** The range of the final balances, without the lowest 10% and the highest 10%. */
  protected usualBalances(scenario: Scenario): string {
    const runs = scenario.outcome()?.runsByEndValue;
    if (!runs) return '';
    const balanceAt = (share: number) =>
      formatMoney(runs[Math.floor(runs.length * share)].endValue);
    return `${balanceAt(0.1)} to ${balanceAt(0.9)}`;
  }

  /**
   * How often the scenario had a higher final balance than the other runs. Both must have the same
   * horizon, so that their runs cover the same periods.
   */
  protected chanceOfMore(scenario: Scenario, otherRuns?: readonly SimulationRun[]): string {
    if (!otherRuns) return '';
    return this.percentOf(
      scenario,
      ({ runs }) =>
        runs.filter((run, index) => run.endValue > otherRuns[index].endValue).length / runs.length,
    );
  }

  protected worst(scenario: Scenario): string {
    return this.percentOf(scenario, ({ summary }) => summary.min);
  }

  protected best(scenario: Scenario): string {
    return this.percentOf(scenario, ({ summary }) => summary.max);
  }

  protected chanceOfLoss(scenario: Scenario): string {
    return this.percentOf(scenario, ({ returns }) => 1 - shareAtLeast(returns, 0));
  }

  protected chanceOfAtLeast(scenario: Scenario, annualizedReturn: number): string {
    return this.percentOf(scenario, ({ returns }) => shareAtLeast(returns, annualizedReturn));
  }

  /** How many periods that don't overlap fit in the data. */
  protected separatePeriods(scenario: Scenario): number {
    const settings = scenario.settings();
    const samples = this.marketData.dataSet(settings)?.monthlySamples ?? [];
    return Math.floor((samples.length - 1) / (settings.horizonYears * 12));
  }

  protected openInSimulator(...scenarios: Scenario[]): void {
    this.store.add(...scenarios.map((scenario) => scenario.settings()));
    void this.router.navigateByUrl('/');
  }

  private percentOf(
    scenario: Scenario,
    select: (outcome: Outcome) => number,
    decimals = 0,
  ): string {
    const outcome = scenario.outcome();
    return outcome ? formatPercent(select(outcome), decimals) : '';
  }

  private createScenario(
    colorSlot: number,
    startSavings: number,
    monthlySavings: number,
    horizonYears: number,
    afterInflation = false,
  ): Scenario {
    const kind = monthlySavings > 0 ? 'monthly' : 'lumpSum';
    return new Scenario(
      {
        kind,
        withDividends: true,
        afterInflation,
        startSavings,
        monthlySavings,
        horizonYears,
      },
      colorSlot,
      this.marketData,
    );
  }
}
