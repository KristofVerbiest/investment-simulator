import { httpResource } from '@angular/common/http';
import { computed, Injectable } from '@angular/core';
import { reinvestDividends } from '../domain/dividends';
import { adjustForInflation } from '../domain/inflation';
import { firstSampleOfEachMonth, parseSamples, Sample } from '../domain/sample';

/** What the returns of a simulation include. The two choices are independent of each other. */
export interface DataOptions {
  readonly withDividends: boolean;
  readonly afterInflation: boolean;
}

/** Historical values that simulations can be based on. */
export interface DataSet extends DataOptions {
  readonly name: string;
  readonly samples: readonly Sample[];
  /** The first sample of every month. */
  readonly monthlySamples: readonly Sample[];
}

/** Loads the historical data from the files in public/data. */
@Injectable({ providedIn: 'root' })
export class MarketData {
  private readonly sp500 = httpResource.text(() => 'data/sp500.csv', { parse: parseSamples });
  private readonly dividends = httpResource.text(() => 'data/dividends.csv', {
    parse: parseSamples,
  });
  private readonly cpi = httpResource.text(() => 'data/cpi.csv', { parse: parseSamples });

  /** The S&P 500 in every combination of the options. Undefined until all data is loaded. */
  readonly dataSets = computed<readonly DataSet[] | undefined>(() => {
    if (!this.sp500.hasValue() || !this.dividends.hasValue() || !this.cpi.hasValue()) {
      return undefined;
    }

    const prices = this.sp500.value();
    const withDividends = reinvestDividends(firstSampleOfEachMonth(prices), this.dividends.value());
    const cpi = this.cpi.value();
    return [
      createDataSet('Price only', prices, { withDividends: false, afterInflation: false }),
      createDataSet('With dividends', withDividends, {
        withDividends: true,
        afterInflation: false,
      }),
      createDataSet('Price only, after inflation', adjustForInflation(prices, cpi), {
        withDividends: false,
        afterInflation: true,
      }),
      createDataSet('With dividends, after inflation', adjustForInflation(withDividends, cpi), {
        withDividends: true,
        afterInflation: true,
      }),
    ];
  });

  readonly hasFailed = computed(
    () => !!this.sp500.error() || !!this.dividends.error() || !!this.cpi.error(),
  );

  dataSet({ withDividends, afterInflation }: DataOptions): DataSet | undefined {
    return this.dataSets()?.find(
      (dataSet) =>
        dataSet.withDividends === withDividends && dataSet.afterInflation === afterInflation,
    );
  }

  reload(): void {
    this.sp500.reload();
    this.dividends.reload();
    this.cpi.reload();
  }
}

function createDataSet(name: string, samples: readonly Sample[], options: DataOptions): DataSet {
  return { ...options, name, samples, monthlySamples: firstSampleOfEachMonth(samples) };
}
