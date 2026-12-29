import { Component, computed, inject } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { BalanceChart } from '../../scenario/balance-chart';
import { ComparisonTable } from '../../scenario/comparison-table';
import { DirectComparison } from '../../scenario/direct-comparison';
import { HistogramChart } from '../../scenario/histogram-chart';
import { ReturnsChart } from '../../scenario/returns-chart';
import { haveDifferentTiming, highestShare } from '../../scenario/scenario';
import { nameScenarios } from '../../scenario/scenario-names';
import { ScenarioStore } from '../../scenario/scenario-store';
import { ProbabilityPanel } from './probability-panel';

/** The results of all scenarios, with one tab for every question that the user can have. */
@Component({
  selector: 'app-result-tabs',
  imports: [
    BalanceChart,
    ComparisonTable,
    DirectComparison,
    HistogramChart,
    MatTabsModule,
    ProbabilityPanel,
    ReturnsChart,
  ],
  templateUrl: './result-tabs.html',
  styleUrl: './result-tabs.scss',
})
export class ResultTabs {
  protected readonly store = inject(ScenarioStore);
  protected readonly names = computed(() => nameScenarios(this.store.scenarios()));
  protected readonly haveDifferentTiming = computed(() =>
    haveDifferentTiming(this.store.scenarios()),
  );
  protected readonly highestShare = computed(() => highestShare(this.store.scenarios()));
}
