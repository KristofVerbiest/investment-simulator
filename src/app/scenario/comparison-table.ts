import { Component, computed, inject, input } from '@angular/core';
import { formatPercent } from '../core/format';
import { Theme } from '../core/theme';
import { percentile, shareAtLeast } from '../domain/statistics';
import { Outcome, Scenario } from './scenario';

/** The steps between the labels of the axis, in percentage points. */
const TICK_STEPS = [1, 2, 5, 10, 20, 50, 100];
const MAX_TICK_INTERVALS = 6;

/** The usual returns of a scenario, without the extremes. */
interface UsualReturns {
  readonly p10: number;
  readonly p25: number;
  readonly p75: number;
  readonly p90: number;
}

/**
 * Compares the returns of several scenarios, with one row per scenario. The bars share one axis. It
 * covers the usual returns only: with the extremes included, the bars would become too small.
 */
@Component({
  selector: 'app-comparison-table',
  templateUrl: './comparison-table.html',
  styleUrl: './comparison-table.scss',
})
export class ComparisonTable {
  readonly scenarios = input.required<readonly Scenario[]>();

  private readonly theme = inject(Theme);

  private readonly results = computed(() =>
    this.scenarios().flatMap((scenario) => {
      const outcome = scenario.outcome();
      return outcome ? [{ scenario, outcome, usual: usualReturns(outcome) }] : [];
    }),
  );

  private readonly axis = computed(() =>
    axisTicks(this.results().flatMap(({ usual }) => [usual.p10, usual.p90])),
  );

  protected readonly ticks = computed(() =>
    this.axis().map((value) => ({
      value,
      label: formatPercent(value, 0),
      position: this.position(value),
    })),
  );

  protected readonly rows = computed(() => {
    const colors = this.theme.chartPalette().series;
    return this.results().map(({ scenario, outcome, usual }) => {
      const { median, min } = outcome.summary;
      return {
        id: scenario.id,
        color: colors[scenario.colorSlot],
        isOutdated: scenario.isOutdated(),
        title: scenario.title(),
        median: formatPercent(median),
        chanceOfLoss: formatPercent(1 - shareAtLeast(outcome.returns, 0)),
        worst: formatPercent(min),
        medianPosition: this.position(median),
        line: this.span(usual.p10, usual.p90),
        bar: this.span(usual.p25, usual.p75),
        description:
          `Middle 80%: ${formatPercent(usual.p10)} to ${formatPercent(usual.p90)}. ` +
          `Middle 50%: ${formatPercent(usual.p25)} to ${formatPercent(usual.p75)}.`,
      };
    });
  });

  /** The distance from the start of the axis, as a percentage of its length. */
  private position(value: number): number {
    const ticks = this.axis();
    const [min, max] = [ticks[0], ticks[ticks.length - 1]];
    return ((value - min) / (max - min)) * 100;
  }

  private span(from: number, to: number): { left: number; width: number } {
    const left = this.position(from);
    return { left, width: this.position(to) - left };
  }
}

function usualReturns({ returns }: Outcome): UsualReturns {
  const sorted = [...returns].sort((a, b) => a - b);
  const [p10, p25, p75, p90] = [10, 25, 75, 90].map((percentage) => percentile(sorted, percentage));
  return { p10, p25, p75, p90 };
}

/** Round values at equal distances, from the lowest to the highest value, that include 0. */
export function axisTicks(values: readonly number[]): number[] {
  const min = Math.min(0, ...values) * 100;
  const max = Math.max(0, ...values) * 100;
  const rangeWith = (step: number) => ({
    step,
    first: Math.floor(min / step),
    // At least one interval, also when all values are 0.
    last: Math.max(Math.ceil(max / step), Math.floor(min / step) + 1),
  });
  const ranges = TICK_STEPS.map(rangeWith);
  const { step, first, last } =
    ranges.find((range) => range.last - range.first <= MAX_TICK_INTERVALS) ??
    ranges[ranges.length - 1];
  return Array.from({ length: last - first + 1 }, (_, index) => ((first + index) * step) / 100);
}
