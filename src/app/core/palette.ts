/**
 * Colors for the charts. Charts are drawn on a canvas, so they can't use CSS variables; the surface
 * and ink colors must be kept in sync with styles.scss.
 */
export interface ChartPalette {
  /** One color per scenario. The order matters: neighbors stay distinct for color-blind people. */
  readonly series: readonly string[];
  readonly surface: string;
  readonly ink: string;
  readonly mutedInk: string;
  /** For the historical data. These differ from the colors of the scenarios. */
  readonly priceOnly: string;
  readonly withDividends: string;
  readonly grid: string;
  readonly axis: string;
}

export const LIGHT_PALETTE: ChartPalette = {
  series: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
  surface: '#ffffff',
  ink: '#191919',
  mutedInk: '#666666',
  priceOnly: '#909240',
  withDividends: '#2b33ce',
  grid: '#e7e7e7',
  axis: '#c2c2c2',
};

export const DARK_PALETTE: ChartPalette = {
  series: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
  surface: '#191919',
  ink: '#efefef',
  mutedInk: '#9c9c9c',
  priceOnly: '#93a557',
  withDividends: '#3e54ee',
  grid: '#303030',
  axis: '#474747',
};

export const SERIES_COLOR_COUNT = LIGHT_PALETTE.series.length;
