import { Component, input, output, Signal, signal, viewChild } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { Chart } from './chart';
import { EChartsOption } from './echarts';

export interface FigureTable {
  readonly columns: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

/**
 * A chart with a heading and a description, that can also be shown as a table. The description is
 * passed as content; extra buttons can be added with the `figureActions` attribute, and a legend above
 * the chart with the `figureLegend` attribute.
 */
@Component({
  selector: 'app-chart-figure',
  imports: [Chart, MatIcon, MatIconButton],
  templateUrl: './chart-figure.html',
  styleUrl: './chart-figure.scss',
})
export class ChartFigure {
  readonly heading = input.required<string>();
  /** Without a visible heading, it still describes the chart to people who can't see it. */
  readonly showHeading = input(true);
  readonly option = input.required<EChartsOption>();
  /** Passed as a signal, because it's only needed when the user asks for the table. */
  readonly table = input.required<Signal<FigureTable>>();
  readonly height = input(280);
  readonly xSelected = output<number>();
  readonly legendChanged = output<Record<string, boolean>>();

  protected readonly isTableShown = signal(false);
  private readonly chart = viewChild(Chart);

  zoom(startValue: number, endValue: number): void {
    this.chart()?.zoom(startValue, endValue);
  }
}
