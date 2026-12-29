import { Component, computed, inject, input, signal } from '@angular/core';
import { ChartFigure, FigureTable } from '../charts/chart-figure';
import {
  axisStyle,
  axisTicks,
  tooltipContent,
  TooltipRow,
  tooltipStyle,
} from '../charts/chart-options';
import { EChartsOption } from '../charts/echarts';
import { formatCompactMoney, formatMoney, formatYears } from '../core/format';
import { Theme } from '../core/theme';
import { balancePercentiles, SimulationRun } from '../domain/simulation';
import { Scenario } from './scenario';
import { nameScenarios } from './scenario-names';
import { ScenarioPicker } from './scenario-picker';

const PERCENTILES = [10, 20, 30, 40, 50, 60, 70, 80, 90];
/** Opacity of the areas between the percentiles: the closer to the median, the darker. */
const BAND_OPACITIES = [0.12, 0.2, 0.3, 0.42, 0.42, 0.3, 0.2, 0.12];
const TOOLTIP_PERCENTILES = [90, 70, 50, 30, 10];
const LABELS = new Map([
  [10, '10th percentile'],
  [50, 'Median'],
  [90, '90th percentile'],
]);

const [LOWEST, MEDIAN, HIGHEST] = [10, 50, 90].map((percentile) => PERCENTILES.indexOf(percentile));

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

  private readonly theme = inject(Theme);
  /** The calculation is slow, and usually only one of the scenarios changes. */
  private readonly cache = new WeakMap<readonly SimulationRun[], Float64Array[]>();

  protected readonly items = computed(() => {
    const names = nameScenarios(this.scenarios());
    return this.scenarios().flatMap((scenario) => {
      const runs = scenario.outcome()?.runs;
      if (!runs) return [];
      return [
        {
          scenario,
          name: names.get(scenario) ?? '',
          color: this.theme.chartPalette().series[scenario.colorSlot],
          /** For every percentile, the balance by number of elapsed months. */
          balances: this.percentilesOf(runs),
        },
      ];
    });
  });

  /** The scenario whose spread the user wants to see. */
  protected readonly chosen = signal<Scenario | undefined>(undefined);
  /** A single scenario always shows its spread. */
  protected readonly selected = computed(() => {
    const items = this.items();
    return items.length === 1 ? items[0] : items.find(({ scenario }) => scenario === this.chosen());
  });

  protected readonly option = computed<EChartsOption>(() => {
    const palette = this.theme.chartPalette();
    const items = this.items();
    const selected = this.selected();
    if (items.length === 0) return {};

    // The longest one comes first, because the tooltip looks up the month in the first line.
    const byLength = [...items].sort((a, b) => b.balances[0].length - a.balances[0].length);
    const months = Array.from(byLength[0].balances[0], (_, month) => month);
    const years = (months.length - 1) / 12;
    const monthsPerLabel = 12 * (years <= 10 ? 1 : years <= 20 ? 2 : 5);
    // The scale covers the spread of every scenario, so that it doesn't change with the selection.
    const ticks = axisTicks(items.map((item) => Math.max(...item.balances[HIGHEST])));
    const highest = ticks[ticks.length - 1];
    const formatAxis = highest >= 10_000 ? formatCompactMoney : formatMoney;

    return {
      animation: false,
      grid: { left: 60, right: 104, top: 12, bottom: 44 },
      tooltip: {
        ...tooltipStyle(palette),
        formatter: (params) => {
          const month = (Array.isArray(params) ? params[0] : params).dataIndex;
          return tooltipContent(
            `After ${describeDuration(month)}`,
            items.length === 1
              ? TOOLTIP_PERCENTILES.map((percentile) => ({
                  color: items[0].color,
                  label: LABELS.get(percentile) ?? `${percentile}th percentile`,
                  value: formatMoney(items[0].balances[PERCENTILES.indexOf(percentile)][month]),
                }))
              : items.flatMap((item) => this.describeMonth(item, month)),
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
          lineStyle: { width: 2 },
          z: item === selected ? 4 : 3,
          data: Array.from(item.balances[MEDIAN]),
        })),
        // Halfway the chart, the labels would be on top of the lines of the longer scenarios.
        ...(selected
          ? spreadSeries(selected, selected.balances[0].length === months.length, palette.mutedInk)
          : []),
      ],
    };
  });

  protected readonly table = computed<FigureTable>(() => {
    const items = this.items();
    const columns =
      items.length === 1
        ? PERCENTILES.map((percentile, index) => ({
            label: LABELS.get(percentile) ?? `${percentile}th`,
            balances: items[0].balances[index],
          }))
        : items.flatMap(({ scenario, name, balances }) => [
            { label: `${name}: median`, balances: balances[MEDIAN] },
            ...(scenario === this.selected()?.scenario
              ? [
                  { label: '10th percentile', balances: balances[LOWEST] },
                  { label: '90th percentile', balances: balances[HIGHEST] },
                ]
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

  /** The median, and also the spread if it's shown. Empty if the investment has already ended. */
  private describeMonth(
    item: { scenario: Scenario; name: string; color: string; balances: readonly Float64Array[] },
    month: number,
  ): TooltipRow[] {
    const { scenario, name, color, balances } = item;
    if (month >= balances[0].length) return [];
    const [low, median, high] = [LOWEST, MEDIAN, HIGHEST].map((index) =>
      formatMoney(balances[index][month]),
    );
    return [
      { color, label: name, value: median },
      ...(scenario === this.selected()?.scenario
        ? [{ label: 'Middle 80%', value: `${low} to ${high}` }]
        : []),
    ];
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

/** The areas between the percentiles, and their labels. */
function spreadSeries(
  { color, balances }: { color: string; balances: readonly Float64Array[] },
  hasLabels: boolean,
  labelColor: string,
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
      endLabel: { show: hasLabels, formatter: label, color: labelColor, fontSize: 12 },
      data: Array.from(balances[PERCENTILES.indexOf(percentile)]),
    })),
  ];
}

function describeDuration(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts = [
    ...(years > 0 || rest === 0 ? [formatYears(years)] : []),
    ...(rest > 0 ? [`${rest} ${rest === 1 ? 'month' : 'months'}`] : []),
  ];
  return parts.join(' and ');
}
