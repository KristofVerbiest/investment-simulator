import { annualizedReturn, CashFlow } from './annualized-return';
import { Sample } from './sample';
import { percentile } from './statistics';

/** How somebody invests. A lump sum investment is a plan without monthly savings. */
export interface InvestmentPlan {
  readonly startSavings: number;
  /** Negative to take money out every month, until there is nothing left. */
  readonly monthlySavings: number;
  readonly horizonYears: number;
  /**
   * The yearly interest (0.04 means 4%) on money that is waiting to be invested. The waiting money is
   * spread evenly over the remaining months, so every deposit is higher than the previous one.
   */
  readonly waitingInterest?: number;
}

/**
 * The sum of all deposits, without interest on money that is waiting to be invested. Withdrawals are
 * not subtracted.
 */
export function totalInvestment(plan: InvestmentPlan): number {
  return plan.startSavings + Math.max(0, plan.monthlySavings) * plan.horizonYears * 12;
}

/** What would have happened to a plan that started in one specific month. */
export interface SimulationRun {
  readonly beginDate: number;
  readonly endDate: number;
  readonly endValue: number;
  readonly annualizedReturn: number;
  /** Portfolio value by number of elapsed months; the first item holds the start savings. */
  readonly balances: Float64Array;
  /** The month of the first withdrawal for which there wasn't enough money left, if there is one. */
  readonly ranOutAfter?: number;
}

/**
 * Applies the plan to every period in history that is long enough: the first run starts in the
 * first month, the next run a month later, and so on.
 *
 * @param monthlySamples One sample per month, see `firstSampleOfEachMonth`.
 */
export function simulate(monthlySamples: readonly Sample[], plan: InvestmentPlan): SimulationRun[] {
  const months = plan.horizonYears * 12;
  const runs: SimulationRun[] = [];
  for (let start = 0; start + months < monthlySamples.length; start++) {
    runs.push(simulateRun(monthlySamples, plan, start, months));
  }
  return runs;
}

function simulateRun(
  samples: readonly Sample[],
  { startSavings, monthlySavings, waitingInterest = 0 }: InvestmentPlan,
  start: number,
  months: number,
): SimulationRun {
  const balances = new Float64Array(months + 1);
  const cashFlows: CashFlow[] = [{ date: samples[start].date, amount: startSavings }];
  balances[0] = startSavings;
  let ranOutAfter: number | undefined;

  for (let month = 1; month <= months; month++) {
    const current = samples[start + month];
    const planned = monthlySavings * (1 + waitingInterest / 12) ** month;
    const growth = current.value / samples[start + month - 1].value;
    const available = balances[month - 1] * growth;
    // Negative for a withdrawal, which can't be more than what's left.
    const deposit = Math.max(planned, -available);
    if (deposit > planned) ranOutAfter ??= month;
    balances[month] = available + deposit;
    if (deposit !== 0) cashFlows.push({ date: current.date, amount: deposit });
  }

  const endDate = samples[start + months].date;
  const endValue = balances[months];
  return {
    beginDate: samples[start].date,
    endDate,
    endValue,
    annualizedReturn: annualizedReturn(cashFlows, endValue, endDate),
    balances,
    ranOutAfter,
  };
}

/** The part (0-1) of the runs in which there wasn't enough money for all withdrawals. */
export function chanceOfRunningOut(runs: readonly SimulationRun[]): number {
  return runs.filter(({ ranOutAfter }) => ranOutAfter !== undefined).length / runs.length;
}

/**
 * The number of months after which the given percentage (0-100) of the runs has run out of money.
 * From then on, that percentile of the balances is 0. Undefined when it doesn't get that far.
 */
export function monthsUntilEmpty(
  runs: readonly SimulationRun[],
  percentage: number,
): number | undefined {
  const months = Float64Array.from(runs, ({ ranOutAfter }) => ranOutAfter ?? Infinity).sort();
  const result = percentile(months, percentage);
  return Number.isFinite(result) ? result : undefined;
}

/** Different ways to calculate the same balance lead to different rounding errors. */
const ROUNDING_TOLERANCE = 1e-9;

/**
 * The part (0-1) of the starting months in which the first plan ended with more money than the
 * other one. Both must have the same horizon, so that their runs cover the same periods.
 */
export function chanceOfMore(
  runs: readonly SimulationRun[],
  otherRuns: readonly SimulationRun[],
): number {
  const wins = runs.filter(
    ({ endValue }, index) => endValue > otherRuns[index].endValue * (1 + ROUNDING_TOLERANCE),
  );
  return wins.length / runs.length;
}

/**
 * For each percentile (0-100), the balance that this percentage of the runs stayed below, by number
 * of elapsed months.
 */
export function balancePercentiles(
  runs: readonly SimulationRun[],
  percentiles: readonly number[],
): Float64Array[] {
  const months = runs[0]?.balances.length ?? 0;
  const result = percentiles.map(() => new Float64Array(months));
  const balances = new Float64Array(runs.length);
  for (let month = 0; month < months; month++) {
    runs.forEach((run, index) => (balances[index] = run.balances[month]));
    balances.sort();
    percentiles.forEach((percentage, index) => {
      result[index][month] = percentile(balances, percentage);
    });
  }
  return result;
}
