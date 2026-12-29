import { readFileSync } from 'node:fs';
import { reinvestDividends } from './dividends';
import { parseSamples } from './sample';
import { simulate } from './simulation';
import { shareAtLeast } from './statistics';

const values = (prices: string, dividends: string) =>
  reinvestDividends(
    parseSamples(`date,value\n${prices}`),
    parseSamples(`date,value\n${dividends}`),
  ).map(({ value }) => value);

describe('reinvestDividends', () => {
  it('buys extra shares with one twelfth of the yearly dividend, from the second month on', () => {
    const result = values(
      '2000-01-01,100\n2000-02-01,100\n2000-03-01,200',
      '2000-01-01,120\n2000-02-01,120\n2000-03-01,240',
    );
    [100, 110, 242].forEach((value, index) => expect(result[index]).toBeCloseTo(value, 9));
  });

  it('pays nothing before the first dividend and keeps using the last one', () => {
    const result = values(
      '2000-01-01,100\n2000-02-01,100\n2000-03-01,100\n2000-04-01,100',
      '2000-03-01,120',
    );
    [100, 100, 110, 121].forEach((value, index) => expect(result[index]).toBeCloseTo(value, 9));
  });

  it('gives the expected odds of beating a loan of 20 years', () => {
    const read = (name: string) => parseSamples(readFileSync(`public/data/${name}.csv`, 'utf8'));
    const returns = simulate(reinvestDividends(read('sp500'), read('dividends')), {
      startSavings: 1000,
      monthlySavings: 0,
      horizonYears: 20,
    }).map((run) => run.annualizedReturn);
    expect(shareAtLeast(returns, 0.04)).toBeCloseTo(0.99, 2);
    expect(shareAtLeast(returns, 0.08)).toBeCloseTo(0.52, 2);
  });
});
