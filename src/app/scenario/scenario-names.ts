import { describeAmount, Scenario, ScenarioSettings } from './scenario';
import { formatYears } from '../core/format';

export interface ScenarioNames {
  /** What all scenarios have in common; empty if there's nothing to mention. */
  readonly common: string;
  readonly byScenario: ReadonlyMap<Scenario, string>;
}

/** Descriptions of the parts of a plan. An empty text isn't worth mentioning if all plans have it. */
const PARTS: readonly ((settings: ScenarioSettings) => { short: string; common: string })[] = [
  (settings) => same(describeAmount(settings)),
  ({ horizonYears }) => same(formatYears(horizonYears)),
  ({ withDividends }) =>
    withDividends ? same('with dividends') : { short: 'without dividends', common: '' },
  ({ afterInflation }) =>
    afterInflation ? same('after inflation') : { short: 'before inflation', common: '' },
];

/**
 * Names that only mention the differences between the scenarios, because their titles are nearly the
 * same. Identical scenarios get a number: their position in the list.
 */
export function nameScenarios(scenarios: readonly Scenario[]): ScenarioNames {
  if (scenarios.length === 1) {
    return { common: '', byScenario: new Map([[scenarios[0], scenarios[0].title()]]) };
  }

  const plans = scenarios.map((scenario) => PARTS.map((describe) => describe(scenario.settings())));
  const isCommon = PARTS.map((_, part) =>
    plans.every((plan) => plan[part].short === plans[0][part].short),
  );
  const names = plans.map((plan) =>
    capitalize(
      plan
        .filter((_, part) => !isCommon[part])
        .map(({ short }) => short)
        .join(', '),
    ),
  );
  return {
    common: (plans[0] ?? [])
      .filter(({ common }, part) => isCommon[part] && common)
      .map(({ common }) => common)
      .join(', '),
    byScenario: new Map(
      scenarios.map((scenario, index) => {
        const name = names[index];
        const isUnique = names.filter((other) => other === name).length === 1;
        const number = `Simulation ${index + 1}`;
        return [scenario, isUnique ? name : name ? `${name} (${number.toLowerCase()})` : number];
      }),
    ),
  };
}

function same(text: string): { short: string; common: string } {
  return { short: text, common: text };
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
