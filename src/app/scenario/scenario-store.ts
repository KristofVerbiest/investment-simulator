import { computed, inject, Injectable, signal } from '@angular/core';
import { SERIES_COLOR_COUNT } from '../core/palette';
import { MarketData } from '../data/market-data';
import { commonReturnRange, Scenario, ScenarioKind, ScenarioSettings } from './scenario';

const DEFAULT_SETTINGS: Record<ScenarioKind, ScenarioSettings> = {
  lumpSum: {
    kind: 'lumpSum',
    withDividends: true,
    afterInflation: false,
    startSavings: 1000,
    monthlySavings: 0,
    horizonYears: 10,
  },
  monthly: {
    kind: 'monthly',
    withDividends: true,
    afterInflation: false,
    startSavings: 1000,
    monthlySavings: 100,
    horizonYears: 10,
  },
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
    this.addDefault('lumpSum');
  }

  addDefault(kind: ScenarioKind): void {
    this.add(DEFAULT_SETTINGS[kind]);
  }

  add(...settings: readonly ScenarioSettings[]): void {
    for (const item of settings.slice(0, this.freeSlots())) {
      const scenario = new Scenario(item, this.findFreeColorSlot(), this.marketData);
      this._scenarios.update((scenarios) => [...scenarios, scenario]);
    }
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
