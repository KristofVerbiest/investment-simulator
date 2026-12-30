import { formatMoney, formatYears } from '../core/format';
import { describeAmount, Scenario, ScenarioSettings } from './scenario';

/** Descriptions of the parts of a plan. */
const PARTS: readonly ((settings: ScenarioSettings) => string)[] = [
  describeAmount,
  ({ horizonYears }) => formatYears(horizonYears),
  ({ withDividends }) => (withDividends ? 'with dividends' : 'without dividends'),
  ({ afterInflation }) => (afterInflation ? 'after inflation' : 'before inflation'),
];

/**
 * Names that only mention the differences between the scenarios, because their titles are nearly the
 * same. Identical scenarios get a number: their position in the list.
 */
export function nameScenarios(scenarios: readonly Scenario[]): ReadonlyMap<Scenario, string> {
  if (scenarios.length === 1) return new Map([[scenarios[0], scenarios[0].title()]]);

  const allSettings = scenarios.map((scenario) => scenario.settings());
  const [, ...otherParts] = PARTS;
  const parts = shareStartingAmount(allSettings) ? [describeMonthly, ...otherParts] : PARTS;
  const plans = allSettings.map((settings) => parts.map((describe) => describe(settings)));
  const names = plans.map((plan) =>
    capitalize(plan.filter((text, part) => plans.some((other) => other[part] !== text)).join(', ')),
  );
  return new Map(
    scenarios.map((scenario, index) => {
      const name = names[index];
      const isUnique = names.filter((other) => other === name).length === 1;
      const number = `Simulation ${index + 1}`;
      return [scenario, isUnique ? name : name ? `${name} (${number.toLowerCase()})` : number];
    }),
  );
}

/** Whether all plans start with the same amount, and add or take out something every month. */
function shareStartingAmount(plans: readonly ScenarioSettings[]): boolean {
  return plans.every(
    ({ startSavings, monthlySavings }) =>
      startSavings > 0 && startSavings === plans[0].startSavings && monthlySavings !== 0,
  );
}

/** The sign makes clear that the plan also has a starting amount. */
function describeMonthly({ monthlySavings }: ScenarioSettings): string {
  return `${monthlySavings < 0 ? '−' : '+'}${formatMoney(Math.abs(monthlySavings))} a month`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
