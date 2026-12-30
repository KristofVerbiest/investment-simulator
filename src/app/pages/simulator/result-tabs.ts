import { Component, computed, inject, signal } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { BalanceChart } from '../../scenario/balance-chart';
import { ComparisonTable } from '../../scenario/comparison-table';
import { HistogramChart } from '../../scenario/histogram-chart';
import { ReturnsChart } from '../../scenario/returns-chart';
import { haveDifferentTiming, highestShare, Scenario } from '../../scenario/scenario';
import { ScenarioPicker } from '../../scenario/scenario-picker';
import { ScenarioStore } from '../../scenario/scenario-store';

/** The results of all scenarios, with one tab for every question that the user can have. */
@Component({
  selector: 'app-result-tabs',
  imports: [
    BalanceChart,
    ComparisonTable,
    HistogramChart,
    MatTabsModule,
    ReturnsChart,
    ScenarioPicker,
  ],
  templateUrl: './result-tabs.html',
  styleUrl: './result-tabs.scss',
})
export class ResultTabs {
  protected readonly store = inject(ScenarioStore);
  protected readonly haveDifferentTiming = computed(() =>
    haveDifferentTiming(this.store.scenarios()),
  );
  protected readonly highestShare = computed(() => highestShare(this.store.scenarios()));

  /** The scenario that the user wants to see in the histograms. */
  protected readonly chosen = signal<Scenario | undefined>(undefined);
  protected readonly inHistogram = computed(() => {
    const scenarios = this.store.scenarios();
    return scenarios.find((scenario) => scenario === this.chosen()) ?? scenarios.at(0);
  });
}
