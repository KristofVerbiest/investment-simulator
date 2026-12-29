import { ChartPalette } from '../core/palette';

/** Building blocks that give all charts the same look. */
export const axisStyle = ({ mutedInk, axis, grid }: ChartPalette) => ({
  axisLabel: { color: mutedInk, fontSize: 12, hideOverlap: true },
  axisLine: { lineStyle: { color: axis } },
  axisTick: { show: false },
  splitLine: { lineStyle: { color: grid } },
});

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
  readonly color?: string;
  readonly label: string;
  readonly value: string;
}

/** The content of a tooltip: a title, followed by a value for every series. */
export function tooltipContent(title: string, rows: readonly TooltipRow[]): HTMLElement {
  const root = document.createElement('div');
  root.className = 'chart-tooltip';
  root.append(createElement('div', 'title', title));
  for (const { color, label, value } of rows) {
    const key = createElement('span', 'key');
    if (color) key.style.backgroundColor = color;
    const row = createElement('div', 'row');
    row.append(key, createElement('span', 'label', label), createElement('strong', '', value));
    root.append(row);
  }
  return root;
}

function createElement(tag: string, className: string, text = ''): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}
