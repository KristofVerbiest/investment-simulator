import { computed, signal } from '@angular/core';
import { formatMoney, formatYears } from '../core/format';
import { DataOptions, MarketData } from '../data/market-data';
import { InvestmentPlan, simulate, SimulationRun, totalInvestment } from '../domain/simulation';
import {
  HistogramBin,
  moneyBinSize,
  moneyHistogram,
  percentHistogram,
  summarize,
  Summary,
} from '../domain/statistics';

export interface ScenarioSettings extends InvestmentPlan, DataOptions {}

/** The results of all simulated periods of a scenario. */
export interface Outcome {
  /** In chronological order. */
  readonly runs: readonly SimulationRun[];
  /** From the lowest to the highest end value. */
  readonly runsByEndValue: readonly SimulationRun[];
  readonly returns: readonly number[];
  readonly summary: Summary;
  readonly histogram: readonly HistogramBin[];
}

/** What the user can look at, or can have as a goal. */
export type ResultKind = 'balance' | 'annualizedReturn';

/** The final balance or the return of every simulated period. Balances are sorted, returns aren't. */
export function resultsOf(outcome: Outcome, kind: ResultKind): readonly number[] {
  return kind === 'balance'
    ? outcome.runsByEndValue.map(({ endValue }) => endValue)
    : outcome.returns;
}

/** The final balance or the return of one simulated period. */
export function resultOf(run: SimulationRun, kind: ResultKind): number {
  return kind === 'balance' ? run.endValue : run.annualizedReturn;
}

let nextId = 1;

/** An investment plan of the user. The outcome is recalculated when the settings change. */
export class Scenario {
  /** Unique, unlike the title. */
  readonly id = `scenario-${nextId++}`;
  readonly settings;
  /**
   * Whether the plan is being edited and isn't valid at the moment. The outcome is still the one of
   * the last valid settings.
   */
  readonly isOutdated = signal(false);

  constructor(
    settings: ScenarioSettings,
    /** Index of the color in the chart palette; stays the same as long as the scenario exists. */
    readonly colorSlot: number,
    private readonly marketData: MarketData,
  ) {
    this.settings = signal(settings);
  }

  readonly title = computed(() => {
    const settings = this.settings();
    const { horizonYears, withDividends, afterInflation } = settings;
    return [
      describeAmount(settings),
      formatYears(horizonYears),
      ...(withDividends ? ['with dividends'] : []),
      ...(afterInflation ? ['after inflation'] : []),
    ].join(', ');
  });

  /** Undefined as long as the market data isn't loaded. */
  readonly outcome = computed<Outcome | undefined>(() => {
    const settings = this.settings();
    const dataSet = this.marketData.dataSet(settings);
    if (!dataSet) return undefined;

    const runs = simulate(dataSet.monthlySamples, settings);
    if (runs.length < 2) return undefined;

    const returns = runs.map((run) => run.annualizedReturn);
    return {
      runs,
      runsByEndValue: [...runs].sort((a, b) => a.endValue - b.endValue),
      returns,
      summary: summarize(returns),
      histogram: percentHistogram(returns),
    };
  });
}

/** Whether the plan takes money out every month, instead of adding it. */
export function hasWithdrawals({ monthlySavings }: InvestmentPlan): boolean {
  return monthlySavings < 0;
}

export function describeAmount({ startSavings, monthlySavings }: InvestmentPlan): string {
  if (monthlySavings === 0) return formatMoney(startSavings);
  if (monthlySavings < 0) {
    return `${formatMoney(startSavings)} − ${formatMoney(-monthlySavings)} a month`;
  }
  const monthly = `${formatMoney(monthlySavings)} a month`;
  return startSavings > 0 ? `${formatMoney(startSavings)} + ${monthly}` : monthly;
}

/**
 * Whether the scenarios invest another part of their money at the start. The return ignores the money
 * that is still waiting to be invested, so it isn't a fair comparison between these scenarios.
 * Scenarios with withdrawals are left out: they have no money that is waiting.
 */
export function haveDifferentTiming(scenarios: readonly Scenario[]): boolean {
  const shares = scenarios
    .map((scenario) => scenario.settings())
    .filter((settings) => !hasWithdrawals(settings))
    .map((settings) => settings.startSavings / totalInvestment(settings));
  return shares.some((share) => Math.abs(share - shares[0]) > 1e-9);
}

/**
 * Whether two scenarios have the same return or final balance in every period. That doesn't require
 * the same settings: the return of a lump sum doesn't depend on the amount, for example.
 */
export function haveSameResults(a: Scenario, b: Scenario, kind: ResultKind): boolean {
  const runs = a.outcome()?.runs;
  const others = b.outcome()?.runs;
  return (
    !!runs &&
    runs.length === others?.length &&
    runs.every((run, index) => {
      const value = resultOf(run, kind);
      // Different amounts lead to different rounding errors.
      const tolerance = 1e-6 * Math.max(1, Math.abs(value));
      return Math.abs(value - resultOf(others[index], kind)) < tolerance;
    })
  );
}

export interface ReturnRange {
  readonly min: number;
  readonly max: number;
}

/**
 * Whether only some of the scenarios are adjusted for inflation. The same goal then doesn't mean the
 * same for all of them.
 */
export function haveMixedInflation(scenarios: readonly Scenario[]): boolean {
  return new Set(scenarios.map((scenario) => scenario.settings().afterInflation)).size > 1;
}

/** The highest final balance of all scenarios, so that their histograms can be compared. */
export function highestBalance(scenarios: readonly Scenario[]): number {
  return Math.max(
    0,
    ...scenarios.map((scenario) => scenario.outcome()?.runsByEndValue.at(-1)?.endValue ?? 0),
  );
}

/** The share (0-1) of the highest bar in the histograms of all scenarios. */
export function highestShare(scenarios: readonly Scenario[], kind: ResultKind): number {
  const binSize = moneyBinSize(highestBalance(scenarios));
  return Math.max(
    0,
    ...scenarios.flatMap((scenario) => {
      const outcome = scenario.outcome();
      if (!outcome) return [];
      const bins =
        kind === 'balance' ? moneyHistogram(resultsOf(outcome, kind), binSize) : outcome.histogram;
      return bins.map(({ count }) => count / outcome.returns.length);
    }),
  );
}

/** The range of returns that covers all scenarios, so that their histograms can be compared. */
export function commonReturnRange(scenarios: readonly Scenario[]): ReturnRange {
  const bins = scenarios.flatMap((scenario) => scenario.outcome()?.histogram ?? []);
  return {
    min: Math.min(0, ...bins.map((bin) => bin.from)),
    max: Math.max(0, ...bins.map((bin) => bin.to)),
  };
}
