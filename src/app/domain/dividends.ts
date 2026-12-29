import { Sample } from './sample';

/**
 * The value of an investment that follows the prices and reinvests its dividends. It starts at the
 * first price.
 *
 * @param monthlyPrices One sample per month, see `firstSampleOfEachMonth`.
 * @param yearlyDividends The dividends of a whole year, in the same unit as the prices. One twelfth
 * is paid out every month. The two series don't have to share their dates: every month uses the most
 * recent dividend from that day or earlier. Before the first one, no dividends are paid.
 */
export function reinvestDividends(
  monthlyPrices: readonly Sample[],
  yearlyDividends: readonly Sample[],
): Sample[] {
  const result: Sample[] = [];
  let shares = 1;
  let next = 0;
  let dividend = 0;
  for (const [index, { date, value: price }] of monthlyPrices.entries()) {
    while (next < yearlyDividends.length && date >= yearlyDividends[next].date) {
      dividend = yearlyDividends[next++].value;
    }
    if (index > 0) shares *= 1 + dividend / 12 / price;
    result.push({ date, value: shares * price });
  }
  return result;
}
