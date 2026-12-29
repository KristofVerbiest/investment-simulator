import { Component, inject } from '@angular/core';
import { DataStatus } from '../../data/data-status';
import { MarketData } from '../../data/market-data';
import { ComparisonTable } from '../../scenario/comparison-table';
import { ReturnsChart } from '../../scenario/returns-chart';
import { ScenarioStore } from '../../scenario/scenario-store';
import { PlanList } from './plan-list';
import { ProbabilityPanel } from './probability-panel';
import { ScenarioCard } from './scenario-card';

@Component({
  selector: 'app-simulator-page',
  imports: [ComparisonTable, DataStatus, PlanList, ProbabilityPanel, ReturnsChart, ScenarioCard],
  templateUrl: './simulator-page.html',
  styleUrl: './simulator-page.scss',
})
export class SimulatorPage {
  protected readonly marketData = inject(MarketData);
  protected readonly store = inject(ScenarioStore);
}
