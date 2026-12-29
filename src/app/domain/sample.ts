/** The value of a market index (or price index) on a given day. */
export interface Sample {
  /** Midnight UTC of the day, in milliseconds since the Unix epoch. */
  readonly date: number;
  readonly value: number;
}

export const MS_PER_DAY = 86_400_000;

/**
 * Parses a `date,value` CSV file (ISO dates, header row, oldest sample first).
 * Throws when a row is malformed or out of order, so bad data never reaches the simulations.
 */
export function parseSamples(csv: string): Sample[] {
  const [header, ...rows] = csv.trim().split(/\r?\n/);
  if (header?.trim() !== 'date,value') {
    throw new Error(`Expected a "date,value" header but found "${header}".`);
  }

  const samples: Sample[] = [];
  for (const [index, row] of rows.entries()) {
    const [isoDate, rawValue] = row.split(',');
    const date = Date.parse(`${isoDate}T00:00:00Z`);
    const value = Number(rawValue);
    const previous = samples.at(-1);
    if (Number.isNaN(date) || !(value > 0) || (previous && date <= previous.date)) {
      throw new Error(`Invalid sample on line ${index + 2}: "${row}".`);
    }
    samples.push({ date, value });
  }
  return samples;
}

/** Keeps only the first available sample of every calendar month. */
export function firstSampleOfEachMonth(samples: readonly Sample[]): Sample[] {
  const result: Sample[] = [];
  let currentMonth: number | undefined;
  for (const sample of samples) {
    const date = new Date(sample.date);
    const month = date.getUTCFullYear() * 12 + date.getUTCMonth();
    if (month !== currentMonth) {
      result.push(sample);
      currentMonth = month;
    }
  }
  return result;
}
