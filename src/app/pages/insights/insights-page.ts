import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatMoney, formatPercent, formatWholeYears, formatYears } from '../../core/format';
import { DataStatus } from '../../data/data-status';
import { MarketData } from '../../data/market-data';
import { annualizedReturn } from '../../domain/annualized-return';
import {
  chanceOfMore,
  chanceOfRunningOut,
  monthsUntilEmpty,
  simulate,
  SimulationRun,
  totalInvestment,
} from '../../domain/simulation';
import { shareAtLeast, summarize } from '../../domain/statistics';
import { BalanceChart } from '../../scenario/balance-chart';
import { HistogramChart } from '../../scenario/histogram-chart';
import { ReturnsChart } from '../../scenario/returns-chart';
import { commonReturnRange, highestBalance, Outcome, Scenario } from '../../scenario/scenario';
import { SPREAD } from '../../scenario/spread';

/**
 * Conclusions that can be drawn from the simulations. All numbers in the text are calculated, so
 * they stay correct when the data is updated. The conclusions themselves are written by hand!
 */
@Component({
  selector: 'app-insights-page',
  imports: [BalanceChart, DataStatus, HistogramChart, ReturnsChart, RouterLink],
  templateUrl: './insights-page.html',
  styleUrl: './insights-page.scss',
})
export class InsightsPage {
  protected readonly marketData = inject(MarketData);

  protected readonly oneYear = this.createScenario(0, 1000, 0, 1);
  protected readonly tenYears = this.createScenario(1, 1000, 0, 10);
  protected readonly twentyYears = this.createScenario(2, 1000, 0, 20);
  protected readonly horizons = [this.oneYear, this.tenYears, this.twentyYears];

  /** The median return of one year, rounded like in the text. */
  protected readonly typicalReturn = computed(
    () => Math.round((this.oneYear.outcome()?.summary.median ?? 0) * 1000) / 1000,
  );

  /** The same investments, but in constant purchasing power. */
  protected readonly oneYearReal = this.createScenario(0, 1000, 0, 1, true);
  protected readonly tenYearsReal = this.createScenario(1, 1000, 0, 10, true);
  protected readonly twentyYearsReal = this.createScenario(2, 1000, 0, 20, true);

  protected readonly allAtOnce = this.createScenario(0, 60_000, 0, 5);
  protected readonly gradually = this.createScenario(1, 0, 1000, 5);
  protected readonly timings = [this.allAtOnce, this.gradually];

  /** Taking out 3%, 4%, 5% and 6% of the starting amount per year, in constant purchasing power. */
  protected readonly withdrawals = [300, 400, 500, 600].map((amount, colorSlot) =>
    this.createScenario(colorSlot, 120_000, -amount, 30, true),
  );

  /** The gradual investment, if the money that is still waiting earns 4% interest. */
  protected readonly graduallyWithInterest = computed(() => {
    const settings = this.gradually.settings();
    const samples = this.marketData.dataSet(settings)?.monthlySamples;
    return samples && simulate(samples, { ...settings, waitingInterest: 0.04 });
  });

  protected readonly horizonRange = computed(() => commonReturnRange(this.horizons));
  protected readonly twentyYearRange = computed(() => commonReturnRange([this.twentyYears]));
  /** The interest that the 20-year investment is compared to; changes with a click in the chart. */
  protected readonly debtInterest = signal(0.04);
  protected readonly debtHeading = computed(
    () =>
      'Returns of a 20-year investment with dividends, ' +
      `compared to ${formatPercent(this.debtInterest(), 0)} interest`,
  );

  protected readonly timingHighestBalance = computed(() => highestBalance(this.timings));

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

  protected monthlyWithdrawal(scenario: Scenario): string {
    return formatMoney(-scenario.settings().monthlySavings);
  }

  /** What is taken out per year, as a percentage of the starting amount. */
  protected yearlyWithdrawal(scenario: Scenario): string {
    const { startSavings, monthlySavings } = scenario.settings();
    return formatPercent((-monthlySavings * 12) / startSavings, 0);
  }

  protected medianBalance(scenario: Scenario): string {
    const summary = this.balanceSummaries().get(scenario);
    return summary ? formatMoney(summary.median) : '';
  }

  /** The range of the final balances, without the lowest 10% and the highest 10%. */
  protected usualBalances(scenario: Scenario): string {
    const runs = scenario.outcome()?.runsByEndValue;
    if (!runs) return '';
    const balanceAt = (share: number) =>
      formatMoney(runs[Math.floor(runs.length * share)].endValue);
    return `${balanceAt(0.1)} to ${balanceAt(0.9)}`;
  }

  /** How often the scenario had a higher final balance than the other runs. */
  protected chanceOfMore(scenario: Scenario, otherRuns?: readonly SimulationRun[]): string {
    if (!otherRuns) return '';
    return this.percentOf(scenario, ({ runs }) => chanceOfMore(runs, otherRuns));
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

  /** How often more than this part (0-1) of the invested money was lost. */
  protected chanceOfLosingMoreThan(scenario: Scenario, part: number): string {
    const minimum = totalInvestment(scenario.settings()) * (1 - part);
    return this.percentOf(
      scenario,
      ({ runs }) => runs.filter(({ endValue }) => endValue < minimum).length / runs.length,
      1,
    );
  }

  protected chanceOfRunningOut(scenario: Scenario): string {
    return this.percentOf(scenario, ({ runs }) => chanceOfRunningOut(runs), 1);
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

  protected chanceOfAtLeast(scenario: Scenario, annualizedReturn: number): string {
    return this.percentOf(scenario, ({ returns }) => shareAtLeast(returns, annualizedReturn));
  }

  /** How many periods that don't overlap fit in the data. */
  protected separatePeriods(scenario: Scenario): number {
    const settings = scenario.settings();
    const samples = this.marketData.dataSet(settings)?.monthlySamples ?? [];
    return Math.floor((samples.length - 1) / (settings.horizonYears * 12));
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
    return new Scenario(
      {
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
