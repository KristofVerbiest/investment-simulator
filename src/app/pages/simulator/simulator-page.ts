import { Component, inject } from '@angular/core';
import { DataStatus } from '../../data/data-status';
import { MarketData } from '../../data/market-data';
import { ScenarioStore } from '../../scenario/scenario-store';
import { PlanList } from './plan-list';
import { ResultTabs } from './result-tabs';

@Component({
  selector: 'app-simulator-page',
  imports: [DataStatus, PlanList, ResultTabs],
  templateUrl: './simulator-page.html',
  styleUrl: './simulator-page.scss',
})
export class SimulatorPage {
  protected readonly marketData = inject(MarketData);
  protected readonly store = inject(ScenarioStore);
}
