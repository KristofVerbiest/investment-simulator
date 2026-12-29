import { adjustForInflation } from './inflation';
import { firstSampleOfEachMonth, parseSamples } from './sample';

describe('parseSamples', () => {
  it('reads dates as UTC and tolerates Windows line endings', () => {
    expect(parseSamples('date,value\r\n1950-01-03,16.66\r\n1950-01-04,16.85\r\n')).toEqual([
      { date: Date.UTC(1950, 0, 3), value: 16.66 },
      { date: Date.UTC(1950, 0, 4), value: 16.85 },
    ]);
  });

  it.each([
    ['a missing header', '1950-01-03,16.66'],
    ['an invalid date', 'date,value\n1950-13-03,16.66'],
    ['a missing value', 'date,value\n1950-01-03,'],
    ['dates that are out of order', 'date,value\n1950-01-04,1\n1950-01-03,1'],
  ])('rejects %s', (_, csv) => {
    expect(() => parseSamples(csv)).toThrow();
  });
});

describe('firstSampleOfEachMonth', () => {
  it('also starts a new month when a whole year of data is missing', () => {
    const samples = parseSamples(
      'date,value\n1950-01-03,1\n1950-01-04,2\n1950-02-01,3\n1951-02-05,4',
    );
    expect(firstSampleOfEachMonth(samples).map(({ value }) => value)).toEqual([1, 3, 4]);
  });
});

describe('adjustForInflation', () => {
  it('uses the most recent price index and skips days without one', () => {
    const samples = parseSamples(
      'date,value\n2000-01-01,10\n2000-02-10,10\n2000-03-10,10\n2000-09-01,10',
    );
    const prices = parseSamples('date,value\n2000-02-01,100\n2000-03-01,200');
    expect(adjustForInflation(samples, prices).map(({ value }) => value)).toEqual([10, 5, 5]);
  });

  it('uses the price index of the same day', () => {
    const samples = parseSamples('date,value\n2000-02-01,10\n2000-03-01,10');
    const prices = parseSamples('date,value\n2000-02-01,100\n2000-03-01,200');
    expect(adjustForInflation(samples, prices).map(({ value }) => value)).toEqual([10, 5]);
  });
});
