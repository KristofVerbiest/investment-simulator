import { httpResource } from '@angular/common/http';
import { computed, Injectable } from '@angular/core';
import { adjustForInflation } from '../domain/inflation';
import { firstSampleOfEachMonth, parseSamples, Sample } from '../domain/sample';

export type DataSetId = 'sp500' | 'sp500Real';

/** Historical prices that simulations can be based on. */
export interface DataSet {
  readonly id: DataSetId;
  readonly name: string;
  readonly samples: readonly Sample[];
  /** The first sample of every month. */
  readonly monthlySamples: readonly Sample[];
}

/** Loads the historical data from the files in public/data. */
@Injectable({ providedIn: 'root' })
export class MarketData {
  private readonly sp500 = httpResource.text(() => 'data/sp500.csv', { parse: parseSamples });
  private readonly cpi = httpResource.text(() => 'data/cpi.csv', { parse: parseSamples });

  /** Undefined until all data is loaded. */
  readonly dataSets = computed<readonly DataSet[] | undefined>(() => {
    if (!this.sp500.hasValue() || !this.cpi.hasValue()) return undefined;

    const sp500 = this.sp500.value();
    return [
      createDataSet('sp500', 'S&P 500', sp500),
      createDataSet(
        'sp500Real',
        'S&P 500, adjusted for inflation',
        adjustForInflation(sp500, this.cpi.value()),
      ),
    ];
  });

  readonly hasFailed = computed(() => !!this.sp500.error() || !!this.cpi.error());

  dataSet(id: DataSetId): DataSet | undefined {
    return this.dataSets()?.find((dataSet) => dataSet.id === id);
  }

  reload(): void {
    this.sp500.reload();
    this.cpi.reload();
  }
}

function createDataSet(id: DataSetId, name: string, samples: readonly Sample[]): DataSet {
  return { id, name, samples, monthlySamples: firstSampleOfEachMonth(samples) };
}
