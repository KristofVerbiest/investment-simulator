import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { MatButton } from '@angular/material/button';
import { DataStatus } from '../../data/data-status';
import { MarketData } from '../../data/market-data';
import { BalanceChart } from '../../scenario/balance-chart';
import { PlanSummary } from '../../scenario/plan-summary';
import { ReturnsChart } from '../../scenario/returns-chart';
import { ScenarioStore } from '../../scenario/scenario-store';
import { GoalSection } from './goal-section';
import { PlanList } from './plan-list';

@Component({
  selector: 'app-simulator-page',
  imports: [BalanceChart, DataStatus, GoalSection, MatButton, PlanList, PlanSummary, ReturnsChart],
  templateUrl: './simulator-page.html',
  styleUrl: './simulator-page.scss',
})
export class SimulatorPage {
  protected readonly marketData = inject(MarketData);
  protected readonly store = inject(ScenarioStore);
  /** The chart by date is only created when the user opens its panel. */
  protected readonly showDates = signal(false);
  private readonly injector = inject(Injector);
  private readonly plans = viewChild<ElementRef<HTMLElement>>('plans');

  /** Continues with the keyboard at the plan, because the button that had the focus disappears. */
  protected start(): void {
    this.store.add();
    afterNextRender(() => this.plans()?.nativeElement.focus({ preventScroll: true }), {
      injector: this.injector,
    });
  }
}
