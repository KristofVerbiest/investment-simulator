import { Component, computed, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { ChartFigure, FigureTable } from '../../charts/chart-figure';
import {
  axisStyle,
  legendStyle,
  tooltipContent,
  tooltipStyle,
  zoomBehavior,
} from '../../charts/chart-options';
import { EChartsOption } from '../../charts/echarts';
import { formatMonth, formatNumber } from '../../core/format';
import { Theme } from '../../core/theme';
import { DataSet, MarketData } from '../../data/market-data';
import { MS_PER_DAY } from '../../domain/sample';

/** A dashed line of 16 by 3 pixels, the size of the other legend icons. */
const DASHED_ICON = 'path://M0,0h6v3h-6zM10,0h6v3h-6z';

/** Enough gridlines to have one every 10 years when the whole period is shown. */
const GRIDLINE_COUNT = 16;

const axisFormat = new Intl.NumberFormat('en-US', { notation: 'compact' });

/** The historical data that the simulations are based on. */
@Component({
  selector: 'app-price-chart',
  imports: [ChartFigure, MatButton, MatCheckbox],
  template: `
    <app-chart-figure
      [heading]="'Historical data, on a ' + (isLogarithmic() ? 'logarithmic' : 'normal') + ' scale'"
      [option]="option()"
      [table]="table"
      [height]="320"
      (legendChanged)="shownNames.set($event)"
    >
      @if (isLogarithmic()) {
        Every horizontal line is ten times as high as the one below it.
      } @else {
        The recent values are so high that the older ones look flat.
      }
      Click on a name to show or hide its line. Drag to scroll; zoom with the slider or with Ctrl +
      mouse wheel.
      <ng-container figureActions>
        <mat-checkbox [checked]="isLogarithmic()" (change)="isLogarithmic.set($event.checked)">
          Logarithmic scale
        </mat-checkbox>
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
  protected readonly isLogarithmic = signal(true);

  private readonly theme = inject(Theme);
  private readonly marketData = inject(MarketData);
  private readonly figure = viewChild.required(ChartFigure);
  private readonly dataSets = computed(() => this.marketData.dataSets() ?? []);

  /** The start of the first decade: the gridlines are counted from the start of the chart. */
  private readonly firstDate = computed(() => {
    const year = new Date(this.dataSets()[0]?.samples[0].date ?? 0).getUTCFullYear();
    return Date.UTC(Math.floor(year / 10) * 10, 0, 1);
  });

  /**
   * Which lines are shown, by name; at first only the one that the simulator starts with. It's kept
   * here, because the chart forgets it when the other options change.
   */
  protected readonly shownNames = linkedSignal<Record<string, boolean>>(() =>
    Object.fromEntries(
      this.dataSets().map(({ name, withDividends, afterInflation }) => [
        name,
        withDividends && !afterInflation,
      ]),
    ),
  );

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
        selected: this.shownNames(),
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
              value: formatNumber((value as [number, number])[1]),
            })),
          );
        },
      },
      xAxis: {
        ...axisStyle(palette),
        type: 'time',
        min: this.firstDate(),
        splitNumber: GRIDLINE_COUNT,
        // The data is monthly, so there's no need for gridlines within a month.
        minInterval: 31 * MS_PER_DAY,
        max: samples.at(-1)?.date,
        splitLine: { ...axisStyle(palette).splitLine, show: true },
      },
      yAxis: {
        ...axisStyle(palette),
        type: this.isLogarithmic() ? 'log' : 'value',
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
        ...lastSamples.map((byYear) => formatNumber(byYear.get(year)?.value ?? NaN)),
      ]),
    };
  });

  protected zoomToLast(years?: number): void {
    const samples = this.dataSets()[0].samples;
    const last = samples[samples.length - 1].date;
    this.figure().zoom(years ? last - years * 365 * MS_PER_DAY : this.firstDate(), last);
  }
}
