/**
 * The results that show how much the outcome of a plan depends on the period, from low to high. The
 * names avoid the terms percentile and median, which not everybody knows.
 */
export const SPREAD = [
  { percentile: 10, label: 'Bad times' },
  { percentile: 50, label: 'Typical' },
  { percentile: 90, label: 'Good times' },
] as const;
