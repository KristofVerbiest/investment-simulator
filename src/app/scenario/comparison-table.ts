import { Component, computed, inject, input } from '@angular/core';
import { formatCompactMoney, formatMoney, formatPercent } from '../core/format';
import { Theme } from '../core/theme';
import { totalInvestment } from '../domain/simulation';
import { percentile, shareAtLeast, summarize } from '../domain/statistics';
import { Outcome, Scenario } from './scenario';
import { nameScenarios } from './scenario-names';
import { Threshold } from './threshold';

const MAX_TICK_INTERVALS = 6;

/** What is compared, and how it's shown. */
interface Measure {
  readonly heading: string;
  readonly axisLabel: string;
  /** The size of one unit of the axis: the labels are multiples of it. */
  readonly unit: number;
  readonly columns: readonly string[];
  /** For the threshold, that is entered in the header of the last column. */
  readonly prefix: string;
  readonly suffix: string;
  readonly inputLabel: string;
  readonly error: string;
  readonly valuesOf: (outcome: Outcome) => readonly number[];
  readonly format: (value: number) => string;
  readonly formatTick: (value: number) => string;
  /** The numbers in the columns. */
  readonly figuresOf: (scenario: Scenario, outcome: Outcome, median: number) => readonly string[];
}

const MEASURES = {
  annualizedReturn: {
    heading: 'Which return can you expect?',
    axisLabel: 'Return per year',
    unit: 0.01,
    columns: ['Median', 'Worst', 'Chance of a loss'],
    prefix: '',
    suffix: '%',
    inputLabel: 'Return per year in percent',
    error: 'Enter a percentage.',
    valuesOf: ({ returns }) => returns,
    format: (value) => formatPercent(value),
    formatTick: (value) => formatPercent(value, 0),
    figuresOf: (_, { returns, summary }, median) => [
      formatPercent(median),
      formatPercent(summary.min),
      formatPercent(1 - shareAtLeast(returns, 0)),
    ],
  },
  balance: {
    heading: 'How much money do you end up with?',
    axisLabel: 'Final balance',
    unit: 1,
    columns: ['Invested', 'Median', 'Worst'],
    prefix: '$',
    suffix: '',
    inputLabel: 'Final balance in dollars',
    error: 'Enter an amount of more than 0.',
    valuesOf: ({ runsByEndValue }) => runsByEndValue.map(({ endValue }) => endValue),
    format: formatMoney,
    formatTick: formatCompactMoney,
    figuresOf: (scenario, { runsByEndValue }, median) => [
      formatMoney(totalInvestment(scenario.settings())),
      formatMoney(median),
      formatMoney(runsByEndValue[0].endValue),
    ],
  },
} satisfies Record<string, Measure>;

/** The usual results of a scenario, without the extremes. */
interface UsualValues {
  readonly p10: number;
  readonly p25: number;
  readonly p75: number;
  readonly p90: number;
}

/**
 * Compares the returns or the final balances of several scenarios, with one row per scenario. The
 * bars share one axis. It covers the usual results only: with the extremes included, the bars would
 * become too small.
 */
@Component({
  selector: 'app-comparison-table',
  templateUrl: './comparison-table.html',
  styleUrl: './comparison-table.scss',
})
export class ComparisonTable {
  readonly scenarios = input.required<readonly Scenario[]>();
  /** The result whose probability is shown; must be of the same kind as `show`. */
  readonly threshold = input.required<Threshold>();
  readonly show = input<keyof typeof MEASURES>('annualizedReturn');

  private readonly theme = inject(Theme);

  protected readonly measure = computed<Measure>(() => MEASURES[this.show()]);

  private readonly results = computed(() =>
    this.scenarios().flatMap((scenario) => {
      const outcome = scenario.outcome();
      if (!outcome) return [];
      const values = this.measure().valuesOf(outcome);
      return [
        { scenario, outcome, values, median: summarize(values).median, usual: usualValues(values) },
      ];
    }),
  );

  /** In units of the measure. */
  private readonly axis = computed(() => {
    const { unit } = this.measure();
    return axisTicks(this.results().flatMap(({ usual }) => [usual.p10 / unit, usual.p90 / unit]));
  });

  protected readonly ticks = computed(() => {
    const { unit, formatTick } = this.measure();
    return this.axis().map((tick) => ({
      value: tick,
      label: formatTick(tick * unit),
      position: this.position(tick * unit),
    }));
  });

  protected readonly rows = computed(() => {
    const colors = this.theme.chartPalette().series;
    const names = nameScenarios(this.scenarios()).byScenario;
    const { format, figuresOf } = this.measure();
    const threshold = this.threshold().value();
    return this.results().map(({ scenario, outcome, values, median, usual }) => ({
      id: scenario.id,
      color: colors[scenario.colorSlot],
      isOutdated: scenario.isOutdated(),
      name: names.get(scenario),
      figures: [
        ...figuresOf(scenario, outcome, median),
        threshold === undefined ? '–' : formatPercent(shareAtLeast(values, threshold)),
      ],
      medianPosition: this.position(median),
      line: this.span(usual.p10, usual.p90),
      bar: this.span(usual.p25, usual.p75),
      description:
        `Middle 80%: ${format(usual.p10)} to ${format(usual.p90)}. ` +
        `Middle 50%: ${format(usual.p25)} to ${format(usual.p75)}.`,
    }));
  });

  protected enter(event: Event): void {
    this.threshold().enter((event.target as HTMLInputElement).value);
  }

  /** Adds the thousands separators when the user is done; while typing, the cursor would jump. */
  protected formatThreshold(): void {
    const value = this.threshold().value();
    if (value !== undefined) this.threshold().set(value);
  }

  /** The distance from the start of the axis, as a percentage of its length. */
  private position(value: number): number {
    const ticks = this.axis();
    const [min, max] = [ticks[0], ticks[ticks.length - 1]];
    return ((value / this.measure().unit - min) / (max - min)) * 100;
  }

  private span(from: number, to: number): { left: number; width: number } {
    const left = this.position(from);
    return { left, width: this.position(to) - left };
  }
}

function usualValues(values: readonly number[]): UsualValues {
  const sorted = [...values].sort((a, b) => a - b);
  const [p10, p25, p75, p90] = [10, 25, 75, 90].map((percentage) => percentile(sorted, percentage));
  return { p10, p25, p75, p90 };
}

/**
 * Round, whole numbers at equal distances, that include 0 and cover all values. The distance is 1, 2
 * or 5, or one of those numbers followed by zeros.
 */
export function axisTicks(values: readonly number[]): number[] {
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  for (let power = 1; ; power *= 10) {
    for (const step of [power, 2 * power, 5 * power]) {
      const first = Math.floor(min / step);
      // At least one interval, also when all values are 0.
      const last = Math.max(Math.ceil(max / step), first + 1);
      if (last - first <= MAX_TICK_INTERVALS) {
        return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step);
      }
    }
  }
}
