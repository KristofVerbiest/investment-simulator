import { Component, computed, inject, input } from '@angular/core';
import { ChartFigure, FigureTable } from '../charts/chart-figure';
import {
  axisStyle,
  axisTicks,
  legendStyle,
  timeAxis,
  tooltipContent,
  TooltipRow,
  tooltipStyle,
  zoomBehavior,
} from '../charts/chart-options';
import { EChartsOption } from '../charts/echarts';
import {
  formatCompactMoney,
  formatMoney,
  formatMonth,
  formatPercent,
  formatShortPercent,
} from '../core/format';
import { Theme } from '../core/theme';
import { MarketData } from '../data/market-data';
import { haveSameResults, resultOf, ResultKind, Scenario } from './scenario';
import { nameScenarios } from './scenario-names';

/** The length of the dashes in a line that is shared by several scenarios. */
const DASH_LENGTH = 10;
/** Opacity of the line of a scenario that is being edited and isn't valid at the moment. */
const OUTDATED_OPACITY = 0.4;

/** What is shown, and how. */
interface Kind {
  readonly name: string;
  readonly plural: string;
  /** The number of units for the ticks of the axis for a value of 1. */
  readonly scale: number;
  readonly format: (value: number) => string;
  readonly formatThreshold: (value: number) => string;
}

const KINDS: Record<ResultKind, Kind> = {
  annualizedReturn: {
    name: 'annualized return',
    plural: 'returns',
    scale: 100,
    format: formatPercent,
    formatThreshold: formatShortPercent,
  },
  balance: {
    name: 'final balance',
    plural: 'final balances',
    scale: 1,
    format: formatMoney,
    formatThreshold: formatMoney,
  },
};

/**
 * The annualized return or the final balance of the scenarios, by the month in which the investment
 * ended. A threshold, such as a goal, can be shown as a line.
 */
@Component({
  selector: 'app-returns-chart',
  imports: [ChartFigure],
  template: `
    <app-chart-figure
      [heading]="heading()"
      [showHeading]="showHeading()"
      [option]="option()"
      [table]="table"
      [height]="height()"
    >
      The {{ kind().name }} of every simulation, by the date on which it ended.
      @if (isThresholdVisible()) {
        The dashed line is your goal: the times above it were good enough.
      }
      @if (hasSharedLines()) {
        Plans with the same {{ kind().plural }} share one line with alternating colors.
      }
      @if (showSlider()) {
        Drag to scroll; zoom with the slider or with Ctrl + mouse wheel.
      }
    </app-chart-figure>
  `,
})
export class ReturnsChart {
  readonly scenarios = input.required<readonly Scenario[]>();
  readonly show = input<ResultKind>('annualizedReturn');
  /** The goal of the user, if there is one. */
  readonly threshold = input<number>();
  readonly heading = input('How the return depends on the timing');
  /** Not needed when the chart is in a panel with the same title. */
  readonly showHeading = input(true);
  readonly height = input(280);
  readonly showSlider = input(false);
  /** Only mentions the differences between the scenarios, instead of their full titles. */
  readonly showShortNames = input(false);

  private readonly theme = inject(Theme);
  private readonly marketData = inject(MarketData);

  protected readonly kind = computed(() => KINDS[this.show()]);

  private readonly series = computed(() => {
    const show = this.show();
    const names = this.showShortNames() ? nameScenarios(this.scenarios()) : undefined;
    return this.scenarios().map((scenario, index, scenarios) => ({
      id: scenario.id,
      name: names?.get(scenario) ?? scenario.title(),
      color: this.theme.chartPalette().series[scenario.colorSlot],
      isOutdated: scenario.isOutdated(),
      resultByEndDate: new Map(
        scenario.outcome()?.runs.map((run) => [run.endDate, resultOf(run, show)]),
      ),
      // The lines of these scenarios coincide, so the last one would hide the others.
      sharedBy: scenarios.filter(
        (other) => other === scenario || haveSameResults(scenario, other, show),
      ).length,
      sharedIndex: scenarios
        .slice(0, index)
        .filter((other) => haveSameResults(scenario, other, show)).length,
    }));
  });
  protected readonly hasSharedLines = computed(() =>
    this.series().some(({ sharedBy }) => sharedBy > 1),
  );

  /**
   * With a threshold, the vertical axis doesn't change when the user zooms in. Otherwise the line
   * could end up outside of the chart. Undefined to let the axis adapt to the visible periods.
   */
  private readonly axis = computed(() => {
    if (this.threshold() === undefined && this.show() === 'annualizedReturn') return undefined;
    const { scale } = this.kind();
    const ticks = axisTicks(
      this.series().flatMap(({ resultByEndDate }) => {
        // All results at once could be too many arguments for a function.
        const results = [...resultByEndDate.values()].sort((a, b) => a - b);
        return results.length > 0 ? [results[0] * scale, results[results.length - 1] * scale] : [];
      }),
    );
    return {
      min: ticks[0] / scale,
      max: ticks[ticks.length - 1] / scale,
      interval: (ticks[1] - ticks[0]) / scale,
    };
  });

  /** An entered goal can be far outside of the chart. */
  protected readonly isThresholdVisible = computed(() => {
    const threshold = this.threshold();
    const axis = this.axis();
    return threshold !== undefined && !!axis && threshold >= axis.min && threshold <= axis.max;
  });

  protected readonly option = computed<EChartsOption>(() => {
    const palette = this.theme.chartPalette();
    const samples = this.marketData.dataSets()?.[0].monthlySamples ?? [];
    const series = this.series();
    const hasLegend = series.length > 1;
    const showSlider = this.showSlider();
    const isBalance = this.show() === 'balance';
    const { format, formatThreshold } = this.kind();
    const axis = this.axis();
    const threshold = this.threshold();
    const formatAmount = (axis?.max ?? 0) >= 10_000 ? formatCompactMoney : formatMoney;

    return {
      useUTC: true,
      animation: false,
      grid: {
        left: isBalance ? 60 : 52,
        right: 16,
        top: hasLegend ? 36 : 12,
        bottom: showSlider ? 64 : 28,
      },
      legend: {
        ...legendStyle(palette),
        show: hasLegend,
        data: series.map(({ id }) => id),
        formatter: (id) => series.find((item) => item.id === id)?.name ?? '',
      },
      dataZoom: zoomBehavior(palette, { showSlider }),
      tooltip: {
        ...tooltipStyle(palette),
        formatter: (params) => {
          const [date] = (Array.isArray(params) ? params[0] : params).value as [number, number];
          const rows = series.flatMap<TooltipRow>(({ name, color, resultByEndDate }) => {
            const value = resultByEndDate.get(date);
            return value === undefined ? [] : [{ color, label: name, value: format(value) }];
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
        min: axis?.min,
        max: axis?.max,
        interval: axis?.interval,
        axisLabel: {
          ...axisStyle(palette).axisLabel,
          formatter: (value: number) => (isBalance ? formatAmount(value) : formatPercent(value, 0)),
        },
      },
      series: [
        ...series.map(({ id, color, isOutdated, resultByEndDate, sharedBy, sharedIndex }) => ({
          type: 'line' as const,
          // ECharts identifies legend entries by name, and scenarios can have the same title.
          name: id,
          data: [...resultByEndDate],
          color,
          showSymbol: false,
          symbolSize: 8,
          lineStyle: {
            width: 2,
            opacity: isOutdated ? OUTDATED_OPACITY : 1,
            join: 'round' as const,
            // The first line is solid; the dashes of the others are drawn next to each other on top.
            ...(sharedIndex === 0
              ? { cap: 'round' as const }
              : {
                  cap: 'butt' as const,
                  type: [DASH_LENGTH, DASH_LENGTH * (sharedBy - 1)],
                  dashOffset: -DASH_LENGTH * sharedIndex,
                }),
          },
        })),
        {
          // Without data, so that these lines stay when a scenario is hidden with the legend.
          type: 'line',
          data: [],
          markLine: {
            silent: true,
            symbol: 'none',
            data: [
              // Emphasizes the line between profit and loss.
              ...(isBalance
                ? []
                : [
                    {
                      yAxis: 0,
                      label: { show: false },
                      lineStyle: { color: palette.mutedInk, width: 1, type: 'solid' as const },
                    },
                  ]),
              ...(threshold !== undefined && this.isThresholdVisible()
                ? [
                    {
                      yAxis: threshold,
                      // At the start, where there are few results. On a phone, it still overlaps them.
                      label: {
                        backgroundColor: `${palette.surface}cc`,
                        padding: 2,
                        position: 'insideStartTop' as const,
                        formatter: formatThreshold(threshold),
                        color: palette.ink,
                        fontSize: 12,
                      },
                      lineStyle: { color: palette.ink, width: 1.5, type: [6, 4] },
                    },
                  ]
                : []),
            ],
          },
        },
      ],
    };
  });

  /** One row for every year, with the last period that ended in that year. */
  protected readonly table = computed<FigureTable>(() => {
    const series = this.series();
    const lastDates = new Map<number, number>();
    for (const { date } of this.marketData.dataSets()?.[0].monthlySamples ?? []) {
      if (series.some(({ resultByEndDate }) => resultByEndDate.has(date))) {
        lastDates.set(new Date(date).getUTCFullYear(), date);
      }
    }
    return {
      columns: ['End date', ...series.map(({ name }) => name)],
      rows: [...lastDates.values()].map((date) => [
        formatMonth(date),
        ...series.map(({ resultByEndDate }) => {
          const value = resultByEndDate.get(date);
          return value === undefined ? '–' : this.kind().format(value);
        }),
      ]),
    };
  });
}
