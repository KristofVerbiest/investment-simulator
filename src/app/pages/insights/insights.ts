import { Type } from '@angular/core';

/** A conclusion that can be drawn from the simulations, with its own page. */
export interface Insight {
  /** The last part of the URL. */
  readonly path: string;
  readonly title: string;
  readonly description: string;
  /** Whether the numbers are from before or after inflation. With both, the text tells which ones. */
  readonly inflation: 'before' | 'after' | 'both';
  readonly load: () => Promise<Type<unknown>>;
}

/** The insights by the question that they answer, in the order in which they can be read. */
export const INSIGHT_GROUPS: readonly {
  readonly question: string;
  readonly insights: readonly Insight[];
}[] = [
  {
    question: 'What can I expect?',
    insights: [
      {
        path: 'high-return',
        title: 'The stock market has given a high return',
        description: 'How fast your money could grow over the years, even after inflation.',
        inflation: 'both',
        load: () => import('./high-return').then((m) => m.HighReturn),
      },
      {
        path: 'short-term-risk',
        title: 'The short-term risk is very high',
        description: 'What can happen to your money in a single year.',
        inflation: 'before',
        load: () => import('./short-term-risk').then((m) => m.ShortTermRisk),
      },
      {
        path: 'longer-horizon',
        title: 'The longer you invest, the lower the risk',
        description: "What becomes more predictable after ten years or more, and what doesn't.",
        inflation: 'both',
        load: () => import('./longer-horizon').then((m) => m.LongerHorizon),
      },
    ],
  },
  {
    question: 'How should I invest?',
    insights: [
      {
        path: 'small-amounts',
        title: "You don't need a large amount to start",
        description: 'How monthly savings compare to $10,000 at the start.',
        inflation: 'after',
        load: () => import('./small-amounts').then((m) => m.SmallAmounts),
      },
      {
        path: 'starting-early',
        title: 'Starting ten years earlier was worth about as much as doubling your money',
        description: 'What helps more: a larger amount, or more time?',
        inflation: 'after',
        load: () => import('./starting-early').then((m) => m.StartingEarly),
      },
      {
        path: 'spreading-out',
        title: 'Investing all at once usually beat spreading it out',
        description: 'Investing $60,000 all at once, or $1,000 a month.',
        inflation: 'before',
        load: () => import('./spreading-out').then((m) => m.SpreadingOut),
      },
    ],
  },
  {
    question: 'What about my situation?',
    insights: [
      {
        path: 'paying-off-debt',
        title: 'Mathematically, investing can be better than paying off a debt',
        description: 'What to do with extra savings when you have a mortgage.',
        inflation: 'before',
        load: () => import('./paying-off-debt').then((m) => m.PayingOffDebt),
      },
      {
        path: 'living-off-savings',
        title: 'Taking out a little more makes running out of money much more likely',
        description: 'How much you can take out every month when you stop working.',
        inflation: 'after',
        load: () => import('./living-off-savings').then((m) => m.LivingOffSavings),
      },
    ],
  },
];

export const INSIGHTS = INSIGHT_GROUPS.flatMap(({ insights }) => insights);
