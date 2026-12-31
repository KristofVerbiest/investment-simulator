import { computed, inject, Injectable, signal } from '@angular/core';
import { SERIES_COLOR_COUNT } from '../core/palette';
import { MarketData } from '../data/market-data';
import { Goal } from './goal';
import { commonReturnRange, Scenario, ScenarioSettings } from './scenario';
import { namePlans } from './scenario-names';

const DEFAULT_SETTINGS: ScenarioSettings = {
  withDividends: true,
  afterInflation: true,
  startSavings: 10_000,
  monthlySavings: 100,
  horizonYears: 10,
};

/**
 * The scenarios that are shown in the simulator. There are none until the user starts one. They are
 * kept when the user visits other pages.
 */
@Injectable({ providedIn: 'root' })
export class ScenarioStore {
  private readonly marketData = inject(MarketData);
  private readonly _scenarios = signal<readonly Scenario[]>([]);

  readonly scenarios = this._scenarios.asReadonly();
  /** In the same order as the scenarios. */
  readonly names = computed(() => [...namePlans(this._scenarios()).values()]);
  /** Every scenario has its own color, so there can't be more scenarios than colors. */
  readonly freeSlots = computed(() => SERIES_COLOR_COUNT - this._scenarios().length);
  readonly returnRange = computed(() => commonReturnRange(this._scenarios()));
  /** The user has at most one goal, for all scenarios together. It's kept, like the scenarios. */
  readonly goal = signal<Goal | undefined>(undefined);
  /** Whether the user has asked for the results. From then on, they follow every change. */
  readonly showResults = signal(false);

  /** Adds a copy of the last scenario, so that only the differences have to be filled in. */
  add(): void {
    if (this.freeSlots() === 0) return;
    const settings = this._scenarios().at(-1)?.settings() ?? DEFAULT_SETTINGS;
    const scenario = new Scenario(settings, this.findFreeColorSlot(), this.marketData);
    this._scenarios.update((scenarios) => [...scenarios, scenario]);
  }

  /** Without scenarios, the page starts from the beginning, also without a goal and results. */
  remove(scenario: Scenario): void {
    this._scenarios.update((scenarios) => scenarios.filter((other) => other !== scenario));
    if (this._scenarios().length > 0) return;
    this.goal.set(undefined);
    this.showResults.set(false);
  }

  private findFreeColorSlot(): number {
    const used = new Set(this._scenarios().map(({ colorSlot }) => colorSlot));
    let slot = 0;
    while (used.has(slot)) slot++;
    return slot;
  }
}
