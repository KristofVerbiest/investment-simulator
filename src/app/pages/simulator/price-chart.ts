import { Component, computed, inject, input, viewChild } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { ChartFigure, FigureTable } from '../../charts/chart-figure';
import {
  axisStyle,
  legendStyle,
  tooltipContent,
  tooltipStyle,
  zoomBehavior,
} from '../../charts/chart-options';
import { EChartsOption } from '../../charts/echarts';
import { formatMonth } from '../../core/format';
import { Theme } from '../../core/theme';
import { DataSet, MarketData } from '../../data/market-data';
import { MS_PER_DAY } from '../../domain/sample';

/** A dashed line of 16 by 3 pixels, the size of the other legend icons. */
const DASHED_ICON = 'path://M0,0h6v3h-6zM10,0h6v3h-6z';

const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const axisFormat = new Intl.NumberFormat('en-US', { notation: 'compact' });

/** The historical data that the simulations are based on. */
@Component({
  selector: 'app-price-chart',
  imports: [ChartFigure, MatButton],
  template: `
    <app-chart-figure
      heading="Historical data"
      [option]="option()"
      [table]="table"
      [height]="320"
      [group]="group()"
    >
      The S&amp;P 500 index follows the largest companies in the US. The values from before 1957
      come from its predecessors. All values are monthly averages. The scale is logarithmic: the
      same distance is always the same change in percent. Drag to scroll; zoom with the slider or
      with Ctrl + mouse wheel.
      <ng-container figureActions>
        @for (years of [1, 5, 10]; track years) {
          <button
            matButton
            class="range"
            [attr.aria-label]="'Zoom to the last ' + years + ' years'"
            (click)="zoomToLast(years)"
          >
            {{ years }}y
          </button>
        }
        <button matButton class="range" aria-label="Show all years" (click)="zoomToLast()">
          All
        </button>
      </ng-container>
    </app-chart-figure>
  `,
  styles: `
    .range {
      min-width: 40px;
      padding: 0 8px;
    }
  `,
})
export class PriceChart {
  /** Charts in the same group are zoomed and scrolled together. */
  readonly group = input<string>();

  private readonly theme = inject(Theme);
  private readonly marketData = inject(MarketData);
  private readonly figure = viewChild.required(ChartFigure);
  private readonly dataSets = computed(() => this.marketData.dataSets() ?? []);

  protected readonly option = computed<EChartsOption>(() => {
    const palette = this.theme.chartPalette();
    // The color tells whether dividends are included, the dashes whether inflation is.
    const colorOf = ({ withDividends }: DataSet) =>
      withDividends ? palette.withDividends : palette.priceOnly;
    const dataSets = this.dataSets();
    const samples = dataSets[0]?.samples ?? [];

    return {
      useUTC: true,
      animation: false,
      grid: { left: 52, right: 16, top: 36, bottom: 64 },
      legend: {
        ...legendStyle(palette),
        data: dataSets.map(({ name, afterInflation }) =>
          afterInflation ? { name, icon: DASHED_ICON } : { name },
        ),
      },
      dataZoom: zoomBehavior(palette, { showSlider: true }),
      tooltip: {
        ...tooltipStyle(palette),
        formatter: (params) => {
          const items = Array.isArray(params) ? params : [params];
          const [date] = items[0].value as [number, number];
          return tooltipContent(
            formatMonth(date),
            items.map(({ seriesName = '', seriesIndex = 0, value }) => ({
              color: colorOf(dataSets[seriesIndex]),
              label: seriesName,
              value: numberFormat.format((value as [number, number])[1]),
            })),
          );
        },
      },
      xAxis: {
        ...axisStyle(palette),
        type: 'time',
        min: samples[0]?.date,
        max: samples.at(-1)?.date,
        splitLine: { show: false },
      },
      yAxis: {
        ...axisStyle(palette),
        type: 'log',
        axisLabel: {
          ...axisStyle(palette).axisLabel,
          formatter: (value: number) => axisFormat.format(value),
        },
      },
      series: dataSets.map((dataSet) => ({
        type: 'line',
        name: dataSet.name,
        data: dataSet.samples.map(({ date, value }) => [date, value]),
        color: colorOf(dataSet),
        sampling: 'lttb',
        showSymbol: false,
        symbolSize: 8,
        lineStyle: {
          width: 2,
          cap: 'round',
          join: 'round',
          type: dataSet.afterInflation ? [6, 4] : 'solid',
        },
      })),
    };
  });

  /** One row for every year, with the last known values of that year. */
  protected readonly table = computed<FigureTable>(() => {
    const dataSets = this.dataSets();
    const lastSamples = dataSets.map(
      ({ samples }) =>
        new Map(samples.map((sample) => [new Date(sample.date).getUTCFullYear(), sample])),
    );
    return {
      columns: ['Date', ...dataSets.map(({ name }) => name)],
      rows: [...(lastSamples[0]?.entries() ?? [])].map(([year, { date }]) => [
        formatMonth(date),
        ...lastSamples.map((byYear) => numberFormat.format(byYear.get(year)?.value ?? NaN)),
      ]),
    };
  });

  protected zoomToLast(years?: number): void {
    const samples = this.dataSets()[0].samples;
    const first = samples[0].date;
    const last = samples[samples.length - 1].date;
    this.figure().zoom(years ? last - years * 365 * MS_PER_DAY : first, last);
  }
}
