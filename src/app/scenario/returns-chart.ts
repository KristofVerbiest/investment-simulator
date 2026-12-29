import { Component, computed, inject, input } from '@angular/core';
import { ChartFigure, FigureTable } from '../charts/chart-figure';
import {
  axisStyle,
  legendStyle,
  timeAxis,
  tooltipContent,
  TooltipRow,
  tooltipStyle,
  zoomBehavior,
} from '../charts/chart-options';
import { EChartsOption } from '../charts/echarts';
import { formatMonth, formatPercent } from '../core/format';
import { Theme } from '../core/theme';
import { MarketData } from '../data/market-data';
import { haveSameReturns, Scenario } from './scenario';
import { nameScenarios } from './scenario-names';

/** The length of the dashes in a line that is shared by several scenarios. */
const DASH_LENGTH = 10;

/** The annualized return of the scenarios, by the month in which the investment ended. */
@Component({
  selector: 'app-returns-chart',
  imports: [ChartFigure],
  template: `
    <app-chart-figure [heading]="heading()" [option]="option()" [table]="table" [height]="height()">
      The annualized return of every simulated period, by the date on which that period ended.
      @if (hasSharedLines()) {
        Simulations with the same returns share one line with alternating colors.
      }
      @if (showSlider()) {
        Drag to scroll; zoom with the slider or with Ctrl + mouse wheel.
      }
    </app-chart-figure>
  `,
})
export class ReturnsChart {
  readonly scenarios = input.required<readonly Scenario[]>();
  readonly heading = input('How the return depends on the timing');
  readonly height = input(280);
  readonly showSlider = input(false);
  /** Only mentions the differences, for pages that show the common part themselves. */
  readonly showShortNames = input(false);

  private readonly theme = inject(Theme);
  private readonly marketData = inject(MarketData);

  private readonly series = computed(() => {
    const names = this.showShortNames() ? nameScenarios(this.scenarios()).byScenario : undefined;
    return this.scenarios().map((scenario, index, scenarios) => ({
      id: scenario.id,
      name: names?.get(scenario) ?? scenario.title(),
      color: this.theme.chartPalette().series[scenario.colorSlot],
      returnByEndDate: new Map(
        scenario.outcome()?.runs.map((run) => [run.endDate, run.annualizedReturn]),
      ),
      // The lines of these scenarios coincide, so the last one would hide the others.
      sharedBy: scenarios.filter((other) => other === scenario || haveSameReturns(scenario, other))
        .length,
      sharedIndex: scenarios.slice(0, index).filter((other) => haveSameReturns(scenario, other))
        .length,
    }));
  });
  protected readonly hasSharedLines = computed(() =>
    this.series().some(({ sharedBy }) => sharedBy > 1),
  );

  protected readonly option = computed<EChartsOption>(() => {
    const palette = this.theme.chartPalette();
    const samples = this.marketData.dataSets()?.[0].monthlySamples ?? [];
    const series = this.series();
    const hasLegend = series.length > 1;
    const showSlider = this.showSlider();

    return {
      useUTC: true,
      animation: false,
      grid: { left: 52, right: 16, top: hasLegend ? 36 : 12, bottom: showSlider ? 64 : 28 },
      legend: {
        ...legendStyle(palette),
        show: hasLegend,
        formatter: (id) => series.find((item) => item.id === id)?.name ?? '',
      },
      dataZoom: zoomBehavior(palette, { showSlider }),
      tooltip: {
        ...tooltipStyle(palette),
        formatter: (params) => {
          const [date] = (Array.isArray(params) ? params[0] : params).value as [number, number];
          const rows = series.flatMap<TooltipRow>(({ name, color, returnByEndDate }) => {
            const value = returnByEndDate.get(date);
            return value === undefined ? [] : [{ color, label: name, value: formatPercent(value) }];
          });
          return tooltipContent(`Ended in ${formatMonth(date)}`, rows);
        },
      },
      xAxis: {
        ...timeAxis(palette, samples),
        axisLine: { ...axisStyle(palette).axisLine, onZero: false },
      },
      yAxis: {
        ...axisStyle(palette),
        type: 'value',
        axisLabel: {
          ...axisStyle(palette).axisLabel,
          formatter: (value: number) => formatPercent(value, 0),
        },
      },
      series: series.map(({ id, color, returnByEndDate, sharedBy, sharedIndex }, index) => ({
        type: 'line',
        // ECharts identifies legend entries by name, and scenarios can have the same title.
        name: id,
        data: [...returnByEndDate],
        color,
        showSymbol: false,
        symbolSize: 8,
        lineStyle: {
          width: 2,
          join: 'round',
          // The first line is solid; the dashes of the others are drawn next to each other on top.
          ...(sharedIndex === 0
            ? { cap: 'round' }
            : {
                cap: 'butt',
                type: [DASH_LENGTH, DASH_LENGTH * (sharedBy - 1)],
                dashOffset: -DASH_LENGTH * sharedIndex,
              }),
        },
        // Emphasizes the line between profit and loss.
        markLine:
          index === 0
            ? {
                silent: true,
                symbol: 'none',
                label: { show: false },
                lineStyle: { color: palette.mutedInk, width: 1, type: 'solid' },
                data: [{ yAxis: 0 }],
              }
            : undefined,
      })),
    };
  });

  /** One row for every year, with the last period that ended in that year. */
  protected readonly table = computed<FigureTable>(() => {
    const series = this.series();
    const lastDates = new Map<number, number>();
    for (const { date } of this.marketData.dataSets()?.[0].monthlySamples ?? []) {
      if (series.some(({ returnByEndDate }) => returnByEndDate.has(date))) {
        lastDates.set(new Date(date).getUTCFullYear(), date);
      }
    }
    return {
      columns: ['End of period', ...series.map(({ name }) => name)],
      rows: [...lastDates.values()].map((date) => [
        formatMonth(date),
        ...series.map(({ returnByEndDate }) => {
          const value = returnByEndDate.get(date);
          return value === undefined ? '–' : formatPercent(value);
        }),
      ]),
    };
  });
}
