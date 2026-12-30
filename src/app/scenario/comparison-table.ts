import { Component, computed, inject, input } from '@angular/core';
import { axisTicks } from '../charts/chart-options';
import { formatCompactMoney, formatMoney, formatPercent, formatShortPercent } from '../core/format';
import { HelpIcon } from '../core/help-icon';
import { Theme } from '../core/theme';
import { percentile, summarize } from '../domain/statistics';
import { formatChance, Goal } from './goal';
import { Outcome, ResultKind, resultsOf, Scenario } from './scenario';
import { nameScenarios } from './scenario-names';

/** What is compared, and how it's shown. */
interface Measure {
  /** Describes the table to people who can't see it. */
  readonly label: string;
  readonly axisLabel: string;
  /** The size of one unit of the axis: the labels are multiples of it. */
  readonly unit: number;
  readonly columns: readonly string[];
  readonly format: (value: number) => string;
  readonly formatTick: (value: number) => string;
  /** The same as in the histogram. */
  readonly formatGoal: (value: number) => string;
  /** The numbers in the columns. */
  readonly figuresOf: (outcome: Outcome, median: number) => readonly string[];
}

const MEASURES: Record<ResultKind, Measure> = {
  annualizedReturn: {
    label: 'Which return can you expect?',
    axisLabel: 'Return per year',
    unit: 0.01,
    columns: ['Median', 'Worst'],
    format: (value) => formatPercent(value),
    formatTick: (value) => formatPercent(value, 0),
    formatGoal: formatShortPercent,
    figuresOf: ({ summary }, median) => [formatPercent(median), formatPercent(summary.min)],
  },
  balance: {
    label: 'How much money do you end up with?',
    axisLabel: 'Final balance',
    unit: 1,
    // The summary already shows them.
    columns: [],
    format: formatMoney,
    formatTick: formatCompactMoney,
    formatGoal: formatMoney,
    figuresOf: () => [],
  },
};

/** The usual results of a scenario, without the extremes. */
interface UsualValues {
  readonly p10: number;
  readonly p25: number;
  readonly p75: number;
  readonly p90: number;
}

/**
 * Compares the returns or the final balances of several scenarios, depending on the goal of the user,
 * with one row per scenario. The bars share one axis. It covers the usual results only: with the extremes included, the bars would
 * become too small.
 */
@Component({
  selector: 'app-comparison-table',
  imports: [HelpIcon],
  templateUrl: './comparison-table.html',
  styleUrl: './comparison-table.scss',
})
export class ComparisonTable {
  readonly scenarios = input.required<readonly Scenario[]>();
  readonly goal = input.required<Goal>();

  private readonly theme = inject(Theme);

  protected readonly barsHelp =
    'Thick bar: half of the results. Thin line: all but the best 10% and the worst 10%. ' +
    'Vertical mark: the median. Dashed line: your goal.';

  protected readonly measure = computed(() => MEASURES[this.goal().kind]);

  private readonly results = computed(() =>
    this.scenarios().flatMap((scenario) => {
      const outcome = scenario.outcome();
      if (!outcome) return [];
      const values = resultsOf(outcome, this.goal().kind);
      return [{ scenario, outcome, median: summarize(values).median, usual: usualValues(values) }];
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

  /** The axis only covers the usual results, so the goal can be outside of it. */
  protected readonly goalMark = computed(() => {
    const goal = this.goal().lastValidValue();
    const position = this.position(goal);
    const label = this.measure().formatGoal(goal);
    if (position < 0) return { side: 'before', position: 0, label: `← ${label}` };
    if (position > 100) return { side: 'after', position: 100, label: `${label} →` };
    return { side: 'inside', position, label };
  });

  protected readonly rows = computed(() => {
    const colors = this.theme.chartPalette().series;
    const names = nameScenarios(this.scenarios());
    const { format, figuresOf } = this.measure();
    return this.results().map(({ scenario, outcome, median, usual }) => {
      const chances = [
        { chance: '90%', value: format(usual.p10) },
        { chance: '75%', value: format(usual.p25) },
        { chance: '50%', value: format(median) },
        { chance: '25%', value: format(usual.p75) },
        { chance: '10%', value: format(usual.p90) },
      ];
      return {
        id: scenario.id,
        color: colors[scenario.colorSlot],
        isOutdated: scenario.isOutdated(),
        name: names.get(scenario),
        chanceOfGoal: formatChance(outcome, this.goal()),
        figures: figuresOf(outcome, median),
        medianPosition: this.position(median),
        line: this.span(usual.p10, usual.p90),
        bar: this.span(usual.p25, usual.p75),
        chances,
        description: `Chance of at least: ${chances.map(({ chance, value }) => `${value}: ${chance}`).join(', ')}`,
      };
    });
  });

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
