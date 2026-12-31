import { ChartPalette } from '../core/palette';
import { MS_PER_DAY, Sample } from '../domain/sample';

/** Enough gridlines to have one every 10 years when the whole period is shown. */
const TIME_GRIDLINE_COUNT = 16;

/** The maximum for `axisTicks`. */
const MAX_TICK_INTERVALS = 6;

/** Building blocks that give all charts the same look. */
export const axisStyle = ({ mutedInk, axis, grid }: ChartPalette) => ({
  axisLabel: { color: mutedInk, fontSize: 12, hideOverlap: true },
  axisLine: { lineStyle: { color: axis } },
  axisTick: { show: false },
  splitLine: { lineStyle: { color: grid } },
});

/** ECharts counts the gridlines from the start of the axis, so that should be a round year. */
export function startOfDecade(date: number): number {
  return Date.UTC(Math.floor(new Date(date).getUTCFullYear() / 10) * 10, 0, 1);
}

/** A time axis for the period of the samples, with gridlines that adapt to the zoom level. */
export const timeAxis = (palette: ChartPalette, samples: readonly Sample[]) => ({
  ...axisStyle(palette),
  type: 'time' as const,
  min: samples.length > 0 ? startOfDecade(samples[0].date) : undefined,
  max: samples.at(-1)?.date,
  splitNumber: TIME_GRIDLINE_COUNT,
  // The data is monthly, so there's no need for gridlines within a month.
  minInterval: 31 * MS_PER_DAY,
  splitLine: { ...axisStyle(palette).splitLine, show: true },
});

/**
 * Round, whole numbers at equal distances, that include 0 and cover all values. The distance is 1, 2
 * or 5, or one of those numbers followed by zeros.
 */
export function axisTicks(values: readonly number[]): number[] {
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  for (let power = 1; ; power *= 10) {
    for (const step of [power, 2 * power, 5 * power]) {
      const first = Math.floor(min / step);
      // At least one interval, also when all values are 0.
      const last = Math.max(Math.ceil(max / step), first + 1);
      if (last - first <= MAX_TICK_INTERVALS) {
        return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step);
      }
    }
  }
}

export const legendStyle = ({ mutedInk, axis }: ChartPalette) => ({
  type: 'scroll' as const,
  top: 0,
  left: 0,
  icon: 'roundRect',
  itemWidth: 16,
  itemHeight: 3,
  itemGap: 20,
  textStyle: { color: mutedInk, fontSize: 12 },
  // Clearly different from the names that are shown, but still readable.
  inactiveColor: `${mutedInk}99`,
  pageTextStyle: { color: mutedInk },
  pageIconColor: mutedInk,
  pageIconInactiveColor: axis,
});

export const tooltipStyle = ({ surface, axis, ink }: ChartPalette) => ({
  trigger: 'axis' as const,
  confine: true,
  transitionDuration: 0,
  backgroundColor: surface,
  borderColor: axis,
  borderWidth: 1,
  padding: [8, 12],
  textStyle: { color: ink, fontSize: 13 },
  axisPointer: { type: 'line' as const, lineStyle: { color: axis, type: 'solid' as const } },
});

/** Scroll and zoom by dragging. The page keeps scrolling normally unless Ctrl is pressed. */
export const zoomBehavior = (
  { mutedInk, axis, grid }: ChartPalette,
  { showSlider }: { showSlider: boolean },
) => [
  {
    id: 'inside',
    type: 'inside' as const,
    zoomOnMouseWheel: 'ctrl' as const,
    preventDefaultMouseMove: false,
  },
  {
    id: 'slider',
    type: 'slider' as const,
    show: showSlider,
    height: 24,
    bottom: 4,
    showDetail: false,
    brushSelect: false,
    borderColor: grid,
    fillerColor: `${mutedInk}22`,
    handleStyle: { color: mutedInk, borderColor: mutedInk },
    moveHandleStyle: { color: axis },
    emphasis: { handleStyle: { color: mutedInk }, moveHandleStyle: { color: mutedInk } },
    dataBackground: { lineStyle: { color: axis }, areaStyle: { color: grid } },
    selectedDataBackground: { lineStyle: { color: mutedInk }, areaStyle: { color: axis } },
  },
];

export interface TooltipRow {
  /** The color of the line or the bars in the chart. */
  readonly color?: string;
  /** For a row about bars instead of a line: their opacity. */
  readonly barOpacity?: number;
  readonly label: string;
  readonly value: string;
}

/** The content of a tooltip: a title, followed by a value for every series. */
export function tooltipContent(title: string, rows: readonly TooltipRow[]): HTMLElement {
  const root = document.createElement('div');
  root.className = 'chart-tooltip';
  root.append(createElement('div', 'title', title));
  for (const { color, barOpacity, label, value } of rows) {
    const key = createElement('span', barOpacity === undefined ? 'key' : 'key bar');
    if (color) key.style.backgroundColor = color;
    if (barOpacity !== undefined) key.style.opacity = String(barOpacity);
    const row = createElement('div', 'row');
    row.append(key, createElement('span', 'label', label), createElement('strong', '', value));
    root.append(row);
  }
  return root;
}

export interface TooltipTableRow {
  /** The color of the line in the chart. */
  readonly color: string;
  readonly label: string;
  /** One value for every column. */
  readonly values: readonly string[];
}

/** The content of a tooltip with several values for every series: a title, followed by a table. */
export function tooltipTable(
  title: string,
  columns: readonly string[],
  rows: readonly TooltipTableRow[],
): HTMLElement {
  const root = document.createElement('div');
  root.className = 'chart-tooltip';
  const header = createElement('tr', '');
  header.append(
    createElement('td', ''),
    createElement('td', ''),
    ...columns.map((column) => createElement('th', '', column)),
  );
  const table = createElement('table', '');
  table.append(header);
  for (const { color, label, values } of rows) {
    const key = createElement('div', 'key');
    key.style.backgroundColor = color;
    const keyCell = createElement('td', '');
    keyCell.append(key);
    const row = createElement('tr', '');
    row.append(
      keyCell,
      createElement('td', 'name', label),
      ...values.map((value) => createElement('td', 'value', value)),
    );
    table.append(row);
  }
  root.append(createElement('div', 'title', title), table);
  return root;
}

function createElement(tag: string, className: string, text = ''): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}
