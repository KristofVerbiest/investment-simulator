import { Sample } from './sample';

/**
 * Expresses the samples in constant dollars, using the consumer price index (CPI).
 * An index level of 100 is the base, so the result is in dollars of the CPI's base period.
 *
 * The two series don't have to share their dates: every sample uses the most recent CPI value from
 * that day or earlier. Samples from before the first CPI value are dropped.
 */
export function adjustForInflation(
  samples: readonly Sample[],
  consumerPrices: readonly Sample[],
): Sample[] {
  const result: Sample[] = [];
  let index = 0;
  for (const { date, value } of samples) {
    while (index + 1 < consumerPrices.length && date >= consumerPrices[index + 1].date) {
      index++;
    }
    const cpi = consumerPrices[index];
    if (cpi && date >= cpi.date) {
      result.push({ date, value: value / (cpi.value / 100) });
    }
  }
  return result;
}
