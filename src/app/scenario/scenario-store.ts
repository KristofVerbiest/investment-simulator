import { computed, inject, Injectable, signal } from '@angular/core';
import { SERIES_COLOR_COUNT } from '../core/palette';
import { MarketData } from '../data/market-data';
import { commonReturnRange, Scenario, ScenarioSettings } from './scenario';
import { createBalanceThreshold, createReturnThreshold } from './threshold';

const DEFAULT_SETTINGS: ScenarioSettings = {
  withDividends: true,
  afterInflation: false,
  startSavings: 1000,
  monthlySavings: 0,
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
  /** Every scenario has its own color, so there can't be more scenarios than colors. */
  readonly freeSlots = computed(() => SERIES_COLOR_COUNT - this._scenarios().length);
  readonly returnRange = computed(() => commonReturnRange(this._scenarios()));
  /** The results that the user asks about; they are kept, like the scenarios. */
  readonly returnThreshold = createReturnThreshold();
  readonly balanceThreshold = createBalanceThreshold();
  /** Whether the user asked for all details, instead of the summary only. */
  readonly showsAllResults = signal(false);

  /** Adds a copy of the last scenario, so that only the differences have to be filled in. */
  add(): void {
    this.insert(this._scenarios().at(-1)?.settings() ?? DEFAULT_SETTINGS, this._scenarios().length);
  }

  /** Adds a copy right after the scenario. */
  duplicate(scenario: Scenario): void {
    this.insert(scenario.settings(), this._scenarios().indexOf(scenario) + 1);
  }

  remove(scenario: Scenario): void {
    this._scenarios.update((scenarios) => scenarios.filter((other) => other !== scenario));
  }

  private insert(settings: ScenarioSettings, index: number): void {
    if (this.freeSlots() === 0) return;
    const scenario = new Scenario(settings, this.findFreeColorSlot(), this.marketData);
    this._scenarios.update((scenarios) => [
      ...scenarios.slice(0, index),
      scenario,
      ...scenarios.slice(index),
    ]);
  }

  private findFreeColorSlot(): number {
    const used = new Set(this._scenarios().map(({ colorSlot }) => colorSlot));
    let slot = 0;
    while (used.has(slot)) slot++;
    return slot;
  }
}
