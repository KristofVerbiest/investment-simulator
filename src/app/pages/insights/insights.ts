import { Type } from '@angular/core';

/** A conclusion that can be drawn from the simulations, with its own page. */
export interface Insight {
  /** The last part of the URL. People can have a link to it, so don't change it. */
  readonly path: string;
  readonly title: string;
  readonly description: string;
  /** Whether the numbers are adjusted for inflation, unless the text says something else. */
  readonly afterInflation: boolean;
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
        path: 'typical-year',
        title: 'Over the years, money grew more slowly than in a typical year',
        description: 'Which return to use when you estimate how your money grows.',
        afterInflation: false,
        load: () => import('./typical-year').then((m) => m.TypicalYear),
      },
      {
        path: 'short-term-risk',
        title: 'The short-term risk is very high',
        description: 'What can happen to your money in a single year.',
        afterInflation: false,
        load: () => import('./short-term-risk').then((m) => m.ShortTermRisk),
      },
      {
        path: 'longer-horizon',
        title: 'A longer investment horizon reduces the chance of a loss',
        description: "What becomes more predictable after ten or twenty years, and what doesn't.",
        afterInflation: false,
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
        afterInflation: true,
        load: () => import('./small-amounts').then((m) => m.SmallAmounts),
      },
      {
        path: 'starting-early',
        title: 'Starting ten years earlier was worth about as much as doubling your money',
        description: 'What helps more: a larger amount, or more time?',
        afterInflation: true,
        load: () => import('./starting-early').then((m) => m.StartingEarly),
      },
      {
        path: 'spreading-out',
        title: "Spreading out an investment didn't reduce the chance of a loss",
        description: 'Investing $60,000 all at once, or $1,000 a month.',
        afterInflation: false,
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
        afterInflation: false,
        load: () => import('./paying-off-debt').then((m) => m.PayingOffDebt),
      },
      {
        path: 'living-off-savings',
        title: 'Taking out a little more makes running out of money much more likely',
        description: 'How much you can take out every month when you stop working.',
        afterInflation: true,
        load: () => import('./living-off-savings').then((m) => m.LivingOffSavings),
      },
    ],
  },
];

export const INSIGHTS = INSIGHT_GROUPS.flatMap(({ insights }) => insights);
