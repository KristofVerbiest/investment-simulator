export interface Summary {
  readonly min: number;
  readonly max: number;
  readonly median: number;
  readonly standardDeviation: number;
}

/** Summarizes a list of at least two values. */
export function summarize(values: readonly number[]): Summary {
  const sorted = [...values].sort((a, b) => a - b);
  const count = sorted.length;
  const mean = sorted.reduce((sum, value) => sum + value, 0) / count;
  const squares = sorted.reduce((sum, value) => sum + (value - mean) ** 2, 0);
  return {
    min: sorted[0],
    max: sorted[count - 1],
    median: (sorted[Math.floor((count - 1) / 2)] + sorted[Math.floor(count / 2)]) / 2,
    standardDeviation: Math.sqrt(squares / (count - 1)),
  };
}

/** The value that the given percentage (0 up to, not including, 100) of the values stays below. */
export function percentile(sortedValues: ArrayLike<number>, percentage: number): number {
  return sortedValues[Math.floor((sortedValues.length * percentage) / 100)];
}

/** The part (0-1) of the values that is at least as high as the threshold. */
export function shareAtLeast(values: readonly number[], threshold: number): number {
  return values.filter((value) => value >= threshold).length / values.length;
}

/** The values from `from` up to (not including) `to`. */
export interface HistogramBin {
  readonly from: number;
  readonly to: number;
  readonly count: number;
}

/** Counts the values per whole percentage point. Bins without any values are left out. */
export function percentHistogram(values: readonly number[]): HistogramBin[] {
  return countPerBin(values.map((value) => value * 100)).map(([percent, count]) => ({
    from: percent / 100,
    to: (percent + 1) / 100,
    count,
  }));
}

/** The maximum for `moneyBinSize`. */
const MAX_MONEY_BINS = 50;

/** A round number of dollars, to divide the amounts up to the highest one in a limited number of bins. */
export function moneyBinSize(highest: number): number {
  return roundUp(Math.max(1, highest) / MAX_MONEY_BINS);
}

/** Counts positive amounts per `size` dollars. Bins without any values are left out. */
export function moneyHistogram(values: readonly number[], size: number): HistogramBin[] {
  return countPerBin(values.map((value) => value / size)).map(([bin, count]) => ({
    from: bin * size,
    to: (bin + 1) * size,
    count,
  }));
}

/** The number of values between every whole number and the next one, in order. */
function countPerBin(values: readonly number[]): [number, number][] {
  const counts = new Map<number, number>();
  for (const value of values) {
    const bin = Math.floor(value);
    counts.set(bin, (counts.get(bin) ?? 0) + 1);
  }
  return [...counts].sort(([a], [b]) => a - b);
}

/** The first number that is 1, 2 or 5, or one of those numbers followed by zeros. */
function roundUp(value: number): number {
  for (let power = 1; ; power *= 10) {
    const step = [power, 2 * power, 5 * power].find((candidate) => candidate >= value);
    if (step) return step;
  }
}
