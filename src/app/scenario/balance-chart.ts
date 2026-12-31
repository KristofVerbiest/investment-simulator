import { Component, computed, inject, input, signal } from '@angular/core';
import { ChartFigure, FigureTable } from '../charts/chart-figure';
import {
  axisStyle,
  axisTicks,
  tooltipContent,
  tooltipStyle,
  tooltipTable,
} from '../charts/chart-options';
import { EChartsOption } from '../charts/echarts';
import { formatCompactMoney, formatMoney, formatMonths, formatYears } from '../core/format';
import { ChartPalette } from '../core/palette';
import { Theme } from '../core/theme';
import { balancePercentiles, monthsUntilEmpty, SimulationRun } from '../domain/simulation';
import { Scenario } from './scenario';
import { nameScenarios } from './scenario-names';
import { ScenarioPicker } from './scenario-picker';
import { SPREAD } from './spread';

const PERCENTILES = [10, 20, 30, 40, 50, 60, 70, 80, 90];
/** Opacity of the areas between the percentiles: the closer to the median, the darker. */
const BAND_OPACITIES = [0.12, 0.2, 0.3, 0.42, 0.42, 0.3, 0.2, 0.12];
/** Opacity of the other lines when a scenario is selected: they can still be compared with it. */
const FADED_OPACITY = 0.4;
/** The space around the lines, for the axes and for a label above the highest line. */
const GRID = { left: 60, right: 16, top: 28, bottom: 44 };
/** The height of a label, in pixels. */
const LABEL_HEIGHT = 20;
const OUT_OF_MONEY = 'Out of money';
const LABELS = new Map<number, string>(SPREAD.map(({ percentile, label }) => [percentile, label]));

const [LOWEST, MEDIAN, HIGHEST] = SPREAD.map(({ percentile }) => PERCENTILES.indexOf(percentile));

/** The percentile of the line of every scenario. */
const LINES = { badTimes: LOWEST, typical: MEDIAN };

/**
 * How the portfolio balance evolves during the investment. Shows the median of every scenario, but
 * the spread between the bad and the good periods of at most one: several areas would be unreadable.
 */
@Component({
  selector: 'app-balance-chart',
  imports: [ChartFigure, ScenarioPicker],
  templateUrl: './balance-chart.html',
  styleUrl: './balance-chart.scss',
})
export class BalanceChart {
  readonly scenarios = input.required<readonly Scenario[]>();
  readonly heading = input('How does the balance change over time?');
  readonly height = input(320);
  /** The names of the scenarios, in the same order. By default, they describe the differences. */
  readonly names = input<readonly string[]>();
  /**
   * For a text about these results: everything is about this line of every scenario, until the user
   * selects one of them to see its spread. By default, the spread has a more prominent place.
   */
  readonly focus = input<'badTimes' | 'typical'>();
  readonly description = input('');

  private readonly theme = inject(Theme);
  /** The calculation is slow, and usually only one of the scenarios changes. */
  private readonly cache = new WeakMap<readonly SimulationRun[], Float64Array[]>();

  protected readonly items = computed(() => {
    const names = nameScenarios(this.scenarios());
    return this.scenarios().flatMap((scenario, index) => {
      const runs = scenario.outcome()?.runs;
      if (!runs) return [];
      return [
        {
          scenario,
          name: this.names()?.[index] ?? names.get(scenario) ?? '',
          color: this.theme.chartPalette().series[scenario.colorSlot],
          /** For every percentile, the balance by number of elapsed months. */
          balances: this.percentilesOf(runs),
          /** For the bad, typical and good times, when the money ran out. */
          emptyAfter: SPREAD.map(({ percentile }) => monthsUntilEmpty(runs, percentile)),
        },
      ];
    });
  });

  /** The scenario whose spread the user wants to see. */
  protected readonly chosen = signal<Scenario | undefined>(undefined);
  private readonly line = computed(() => LINES[this.focus() ?? 'typical']);
  /** A single scenario always shows its spread. */
  protected readonly selected = computed(() => {
    const items = this.items();
    return items.length === 1 ? items[0] : items.find(({ scenario }) => scenario === this.chosen());
  });

  protected readonly hasPicker = computed(() => this.scenarios().length > 1);

  protected readonly option = computed<EChartsOption>(() => {
    const palette = this.theme.chartPalette();
    const items = this.items();
    const selected = this.selected();
    if (items.length === 0) return {};
    const focus = this.focus();
    const line = this.line();

    // The longest one comes first, because the tooltip looks up the month in the first line.
    const byLength = [...items].sort((a, b) => b.balances[0].length - a.balances[0].length);
    const months = Array.from(byLength[0].balances[0], (_, month) => month);
    const years = (months.length - 1) / 12;
    const monthsPerLabel = 12 * (years <= 10 ? 1 : years <= 20 ? 2 : 5);
    // The scale covers the spread of every scenario, so that it doesn't change with the selection.
    // With a focus on one line, that would leave a lot of empty space.
    const ticks = axisTicks(
      items.map((item) => Math.max(...item.balances[focus && item !== selected ? line : HIGHEST])),
    );
    const highest = ticks[ticks.length - 1];
    const formatAxis = highest >= 10_000 ? formatCompactMoney : formatMoney;

    return {
      animation: false,
      grid: GRID,
      tooltip: {
        ...tooltipStyle(palette),
        formatter: (params) => {
          const month = (Array.isArray(params) ? params[0] : params).dataIndex;
          const title = `After ${describeDuration(month)}`;
          // The others have already ended.
          const running = items.filter((item) => month < item.balances[MEDIAN].length);
          const valuesOf = ({ balances, emptyAfter }: (typeof items)[number]) =>
            [LOWEST, MEDIAN, HIGHEST].map((index, position) =>
              month >= (emptyAfter[position] ?? Infinity)
                ? OUT_OF_MONEY
                : formatMoney(balances[index][month]),
            );
          // It can have ended before the others.
          const isSelectedRunning = !!selected && running.includes(selected);
          if (focus && !isSelectedRunning) {
            return tooltipContent(
              title,
              running.map((item) => ({
                color: item.color,
                label: item.name,
                value: valuesOf(item)[focus === 'badTimes' ? 0 : 1],
              })),
            );
          }
          if (items.length > 1 && !focus) {
            return tooltipTable(
              title,
              SPREAD.map(({ label }) => label),
              running.map((item) => ({
                color: item.color,
                label: item.name,
                values: valuesOf(item),
              })),
            );
          }
          // From high to low, like in the chart.
          return tooltipContent(
            items.length > 1 && selected ? `${selected.name}, ${title.toLowerCase()}` : title,
            (selected ? [selected] : []).flatMap((item) => {
              const [bad, typical, good] = valuesOf(item);
              return [
                { label: 'Good times', value: good },
                { color: item.color, label: 'Typical', value: typical },
                { label: 'Bad times', value: bad },
              ];
            }),
          );
        },
      },
      xAxis: {
        ...axisStyle(palette),
        type: 'category',
        boundaryGap: false,
        data: months,
        name: 'Years',
        nameLocation: 'middle',
        nameGap: 28,
        nameTextStyle: { color: palette.mutedInk },
        axisLabel: {
          ...axisStyle(palette).axisLabel,
          interval: (month) => month % monthsPerLabel === 0,
          formatter: (month) => String(Number(month) / 12),
        },
      },
      yAxis: {
        ...axisStyle(palette),
        type: 'value',
        max: highest,
        interval: ticks[1],
        axisLabel: { ...axisStyle(palette).axisLabel, formatter: formatAxis },
      },
      series: [
        ...byLength.map((item) => ({
          type: 'line' as const,
          symbol: 'none',
          color: item.color,
          lineStyle: { width: 2, opacity: !selected || item === selected ? 1 : FADED_OPACITY },
          z: item === selected ? 4 : 3,
          data: Array.from(item.balances[line]),
        })),
        ...(selected
          ? spreadSeries(
              selected,
              // Halfway the chart, the labels would be on top of the lines of the longer scenarios.
              selected.balances[0].length === months.length
                ? placeLabels(
                    selected.balances,
                    (highest * LABEL_HEIGHT) / (this.height() - GRID.top - GRID.bottom),
                    selected.emptyAfter[0],
                  )
                : new Map(),
              months.length - 1,
              palette,
            )
          : []),
      ],
    };
  });

  protected readonly table = computed<FigureTable>(() => {
    const items = this.items();
    const line = this.line();
    const columns =
      items.length === 1
        ? PERCENTILES.map((percentile, index) => ({
            label: describePercentile(percentile),
            balances: items[0].balances[index],
          }))
        : items.flatMap(({ scenario, name, balances }) => [
            { label: this.focus() ? name : `${name}: typical`, balances: balances[line] },
            ...(scenario === this.selected()?.scenario
              ? SPREAD.map(({ percentile, label }) => ({
                  label,
                  index: PERCENTILES.indexOf(percentile),
                }))
                  .filter(({ index }) => index !== line)
                  .map(({ label, index }) => ({ label, balances: balances[index] }))
              : []),
          ]);
    const months = Math.max(0, ...columns.map(({ balances }) => balances.length));
    return {
      columns: ['Years', ...columns.map(({ label }) => label)],
      rows: Array.from({ length: Math.ceil(months / 12) }, (_, year) => [
        String(year),
        ...columns.map(({ balances }) =>
          year * 12 < balances.length ? formatMoney(balances[year * 12]) : '–',
        ),
      ]),
    };
  });

  /** Shows the spread of the scenario, or hides it if it's already shown. */
  protected toggle(scenario: Scenario): void {
    this.chosen.update((chosen) => (chosen === scenario ? undefined : scenario));
  }

  private percentilesOf(runs: readonly SimulationRun[]): Float64Array[] {
    let balances = this.cache.get(runs);
    if (!balances) {
      balances = balancePercentiles(runs, PERCENTILES);
      this.cache.set(runs, balances);
    }
    return balances;
  }
}

type LabelSide = 'above' | 'below';

/**
 * On which side of the lines their labels fit, by percentile. A label that would be on top of another
 * one is left out; the tooltip shows the same names.
 *
 * @param labelHeight In the unit of the balances.
 * @param emptyAfter When the money ran out in bad times. The label is then at that point, instead of at
 *   the end.
 */
export function placeLabels(
  balances: readonly Float64Array[],
  labelHeight: number,
  emptyAfter?: number,
): Map<number, LabelSide> {
  const [bad, typical, good] = [LOWEST, MEDIAN, HIGHEST].map((index) => balances[index].at(-1)!);
  const sides = new Map<number, LabelSide>([[PERCENTILES[HIGHEST], 'above']]);
  if (good - typical >= labelHeight) sides.set(PERCENTILES[MEDIAN], 'above');
  // Below the line, there has to be room above the axis.
  if (bad >= labelHeight) sides.set(PERCENTILES[LOWEST], 'below');
  else if (typical - bad >= labelHeight) sides.set(PERCENTILES[LOWEST], 'above');
  if (emptyAfter !== undefined) {
    sides.delete(PERCENTILES[LOWEST]);
    const position = emptyAfter / (balances[LOWEST].length - 1);
    if (typical < labelHeight && reachesEnd(position)) sides.delete(PERCENTILES[MEDIAN]);
  }
  return sides;
}

/**
 * Whether the label of the point where the money runs out could be on top of the labels at the end.
 * On a phone, it's half as wide as the chart. It's to the right of a point in the first half, and to
 * the left of a point in the second half.
 *
 * @param position From 0 (the start of the chart) to 1 (the end).
 */
function reachesEnd(position: number): boolean {
  return position > 0.8 || (position > 0.3 && position <= 0.5);
}

/**
 * The areas between the percentiles, the labels that have a side, and the point where the money runs
 * out in bad times.
 *
 * @param lastMonth The end of the horizontal axis.
 */
function spreadSeries(
  {
    color,
    balances,
    emptyAfter: [emptyAfter],
  }: {
    color: string;
    balances: readonly Float64Array[];
    emptyAfter: readonly (number | undefined)[];
  },
  labelSides: ReadonlyMap<number, LabelSide>,
  lastMonth: number,
  { ink, surface }: ChartPalette,
) {
  const hiddenLine = {
    type: 'line' as const,
    silent: true,
    symbol: 'none',
    color,
    lineStyle: { opacity: 0 },
  };
  return [
    // The areas are stacked on top of the lowest percentile, which itself is invisible.
    ...PERCENTILES.map((_, index) => ({
      ...hiddenLine,
      stack: 'percentiles',
      areaStyle: { opacity: index === 0 ? 0 : BAND_OPACITIES[index - 1] },
      data: Array.from(balances[index], (balance, month) =>
        index === 0 ? balance : balance - balances[index - 1][month],
      ),
    })),
    // Invisible lines, that only hold the labels.
    ...[...LABELS].map(([percentile, label]) => ({
      ...hiddenLine,
      endLabel: {
        show: labelSides.has(percentile),
        formatter: label,
        color: ink,
        fontSize: 12,
        // Inside the chart, at the end of the line. The outline keeps it readable on top of a line.
        align: 'right' as const,
        verticalAlign:
          labelSides.get(percentile) === 'below' ? ('top' as const) : ('bottom' as const),
        distance: 0,
        padding: [4, 2],
        textBorderColor: surface,
        textBorderWidth: 2,
      },
      data: Array.from(balances[PERCENTILES.indexOf(percentile)]),
    })),
    ...(emptyAfter === undefined
      ? []
      : [
          {
            ...hiddenLine,
            symbol: 'circle',
            symbolSize: 8,
            // Otherwise, it's only shown in the months that have a label on the axis.
            showAllSymbol: true,
            z: 5,
            data: [[emptyAfter, 0]],
            label: {
              show: true,
              formatter: `${LABELS.get(PERCENTILES[LOWEST])}: ${OUT_OF_MONEY.toLowerCase()}`,
              // On the side with the most room.
              position: [emptyAfter > lastMonth / 2 ? 8 : 0, -4],
              align: emptyAfter > lastMonth / 2 ? ('right' as const) : ('left' as const),
              verticalAlign: 'bottom' as const,
              color: ink,
              fontSize: 12,
              textBorderColor: surface,
              textBorderWidth: 2,
            },
          },
        ]),
  ];
}

/** 20 → 20th, 50 → 50th (typical) */
function describePercentile(percentile: number): string {
  const label = LABELS.get(percentile);
  return `${percentile}th${label ? ` (${label.toLowerCase()})` : ''}`;
}

function describeDuration(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts = [
    ...(years > 0 || rest === 0 ? [formatYears(years)] : []),
    ...(rest > 0 ? [formatMonths(rest)] : []),
  ];
  return parts.join(' and ');
}
