import { computed, signal } from '@angular/core';
import { formatMoney, formatYears } from '../core/format';
import { DataOptions, MarketData } from '../data/market-data';
import { InvestmentPlan, simulate, SimulationRun, totalInvestment } from '../domain/simulation';
import { HistogramBin, percentHistogram, summarize, Summary } from '../domain/statistics';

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

export function describeAmount({ startSavings, monthlySavings }: InvestmentPlan): string {
  if (monthlySavings === 0) return `Lump sum of ${formatMoney(startSavings)}`;
  const monthly = `${formatMoney(monthlySavings)} a month`;
  return startSavings > 0 ? `${formatMoney(startSavings)} + ${monthly}` : monthly;
}

/**
 * Whether the final balances of two scenarios can be compared for every starting month: the same
 * investment and horizon, in the same kind of dollars.
 */
export function haveComparableBalances(a: Scenario, b: Scenario): boolean {
  const [plan, other] = [a.settings(), b.settings()];
  return (
    plan.horizonYears === other.horizonYears &&
    plan.afterInflation === other.afterInflation &&
    Math.abs(totalInvestment(plan) - totalInvestment(other)) < 0.005
  );
}

/**
 * Whether the scenarios invest another part of their money at the start. The return ignores the money
 * that is still waiting to be invested, so it isn't a fair comparison between these scenarios.
 */
export function haveDifferentTiming(scenarios: readonly Scenario[]): boolean {
  const shares = scenarios.map((scenario) => {
    const settings = scenario.settings();
    return settings.startSavings / totalInvestment(settings);
  });
  return shares.some((share) => Math.abs(share - shares[0]) > 1e-9);
}

/**
 * Whether two scenarios have the same return in every period. That doesn't require the same
 * settings: the return of a lump sum doesn't depend on the amount, for example.
 */
export function haveSameReturns(a: Scenario, b: Scenario): boolean {
  const returns = a.outcome()?.returns;
  const others = b.outcome()?.returns;
  return (
    !!returns &&
    returns.length === others?.length &&
    // Different amounts lead to different rounding errors.
    returns.every((value, index) => Math.abs(value - others[index]) < 1e-6)
  );
}

export interface ReturnRange {
  readonly min: number;
  readonly max: number;
}

/** The share (0-1) of the most common return in the histograms of all scenarios. */
export function highestShare(scenarios: readonly Scenario[]): number {
  return Math.max(
    0,
    ...scenarios.flatMap((scenario) => {
      const outcome = scenario.outcome();
      return outcome?.histogram.map(({ count }) => count / outcome.returns.length) ?? [];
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
