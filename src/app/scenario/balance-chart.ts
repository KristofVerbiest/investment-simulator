import { Component, computed, inject, input } from '@angular/core';
import { ChartFigure, FigureTable } from '../charts/chart-figure';
import { axisStyle, tooltipContent, tooltipStyle } from '../charts/chart-options';
import { EChartsOption } from '../charts/echarts';
import { formatCompactMoney, formatMoney, formatYears } from '../core/format';
import { Theme } from '../core/theme';
import { balancePercentiles } from '../domain/simulation';
import { Scenario } from './scenario';

const PERCENTILES = [10, 20, 30, 40, 50, 60, 70, 80, 90];
/** Opacity of the areas between the percentiles: the closer to the median, the darker. */
const BAND_OPACITIES = [0.12, 0.2, 0.3, 0.42, 0.42, 0.3, 0.2, 0.12];
const TOOLTIP_PERCENTILES = [90, 70, 50, 30, 10];
const LABELS = new Map([
  [10, '10th percentile'],
  [50, 'Median'],
  [90, '90th percentile'],
]);

/** How the portfolio balance evolves during the investment, from the bad to the good periods. */
@Component({
  selector: 'app-balance-chart',
  imports: [ChartFigure],
  template: `
    <app-chart-figure
      heading="How does the balance grow over time?"
      [option]="option()"
      [table]="table"
      [height]="280"
    >
      The colored area covers the middle 80% of the simulations; the line in the center is the
      median.
    </app-chart-figure>
  `,
})
export class BalanceChart {
  readonly scenario = input.required<Scenario>();

  private readonly theme = inject(Theme);
  /** For every percentile, the balance by number of elapsed months. */
  private readonly balances = computed(() =>
    balancePercentiles(this.scenario().outcome()?.runs ?? [], PERCENTILES),
  );

  protected readonly option = computed<EChartsOption>(() => {
    const palette = this.theme.chartPalette();
    const color = palette.series[this.scenario().colorSlot];
    const balances = this.balances();
    const months = Array.from(balances[0], (_, month) => month);
    const years = (months.length - 1) / 12;
    const monthsPerLabel = 12 * (years <= 10 ? 1 : years <= 20 ? 2 : 5);
    const highest = Math.max(...balances[balances.length - 1]);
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
            TOOLTIP_PERCENTILES.map((percentile) => ({
              color,
              label: LABELS.get(percentile) ?? `${percentile}th percentile`,
              value: formatMoney(balances[PERCENTILES.indexOf(percentile)][month]),
            })),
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
        axisLabel: { ...axisStyle(palette).axisLabel, formatter: formatAxis },
      },
      series: [
        // The areas are stacked on top of the lowest percentile, which itself is invisible.
        ...PERCENTILES.map((_, index) => ({
          type: 'line' as const,
          stack: 'percentiles',
          silent: true,
          symbol: 'none',
          color,
          lineStyle: { opacity: 0 },
          areaStyle: { opacity: index === 0 ? 0 : BAND_OPACITIES[index - 1] },
          data: Array.from(balances[index], (balance, month) =>
            index === 0 ? balance : balance - balances[index - 1][month],
          ),
        })),
        ...[...LABELS].map(([percentile, label]) => ({
          type: 'line' as const,
          symbol: 'none',
          color,
          lineStyle: { width: 2, opacity: percentile === 50 ? 1 : 0 },
          endLabel: { show: true, formatter: label, color: palette.mutedInk, fontSize: 12 },
          data: Array.from(balances[PERCENTILES.indexOf(percentile)]),
        })),
      ],
    };
  });

  protected readonly table = computed<FigureTable>(() => {
    const balances = this.balances();
    const years = Array.from({ length: (balances[0].length - 1) / 12 + 1 }, (_, year) => year);
    return {
      columns: [
        'Years',
        ...PERCENTILES.map((percentile) => LABELS.get(percentile) ?? `${percentile}th`),
      ],
      rows: years.map((year) => [
        String(year),
        ...balances.map((balance) => formatMoney(balance[year * 12])),
      ]),
    };
  });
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
