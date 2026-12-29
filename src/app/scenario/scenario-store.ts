import { computed, inject, Injectable, signal } from '@angular/core';
import { SERIES_COLOR_COUNT } from '../core/palette';
import { MarketData } from '../data/market-data';
import { commonReturnRange, Scenario, ScenarioSettings } from './scenario';

const DEFAULT_SETTINGS: ScenarioSettings = {
  withDividends: true,
  afterInflation: false,
  startSavings: 1000,
  monthlySavings: 0,
  horizonYears: 10,
};

/** The scenarios that are shown in the simulator. They are kept when the user visits other pages. */
@Injectable({ providedIn: 'root' })
export class ScenarioStore {
  private readonly marketData = inject(MarketData);
  private readonly _scenarios = signal<readonly Scenario[]>([]);

  readonly scenarios = this._scenarios.asReadonly();
  /** Every scenario has its own color, so there can't be more scenarios than colors. */
  readonly freeSlots = computed(() => SERIES_COLOR_COUNT - this._scenarios().length);
  readonly returnRange = computed(() => commonReturnRange(this._scenarios()));
  /** The return that splits the histograms in two; shared, to be able to compare scenarios. */
  readonly returnThreshold = signal(0);

  constructor() {
    this.add();
  }

  /** Adds a copy of the last scenario, so that only the differences have to be filled in. */
  add(): void {
    if (this.freeSlots() === 0) return;
    const settings = this._scenarios().at(-1)?.settings() ?? DEFAULT_SETTINGS;
    const scenario = new Scenario(settings, this.findFreeColorSlot(), this.marketData);
    this._scenarios.update((scenarios) => [...scenarios, scenario]);
  }

  remove(scenario: Scenario): void {
    this._scenarios.update((scenarios) => scenarios.filter((other) => other !== scenario));
  }

  private findFreeColorSlot(): number {
    const used = new Set(this._scenarios().map(({ colorSlot }) => colorSlot));
    let slot = 0;
    while (used.has(slot)) slot++;
    return slot;
  }
}
