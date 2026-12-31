import { afterNextRender, Component, ElementRef, inject, Injector, viewChild } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { DataStatus } from '../../data/data-status';
import { MarketData } from '../../data/market-data';
import { BalanceChart } from '../../scenario/balance-chart';
import { PlanSummary } from '../../scenario/plan-summary';
import { ScenarioStore } from '../../scenario/scenario-store';
import { GoalSection } from './goal-section';
import { PlanList } from './plan-list';

@Component({
  selector: 'app-simulator-page',
  imports: [BalanceChart, DataStatus, GoalSection, MatButton, PlanList, PlanSummary],
  templateUrl: './simulator-page.html',
  styleUrl: './simulator-page.scss',
})
export class SimulatorPage {
  protected readonly marketData = inject(MarketData);
  protected readonly store = inject(ScenarioStore);
  private readonly injector = inject(Injector);
  private readonly plans = viewChild<ElementRef<HTMLElement>>('plans');
  private readonly results = viewChild<ElementRef<HTMLElement>>('results');

  /** Continues with the keyboard at the plan, because the button that had the focus disappears. */
  protected start(): void {
    this.store.add();
    afterNextRender(() => this.plans()?.nativeElement.focus({ preventScroll: true }), {
      injector: this.injector,
    });
  }

  protected showResults(): void {
    this.store.showResults.set(true);
    afterNextRender(() => moveTo(this.results()?.nativeElement), { injector: this.injector });
  }

  protected showPlans(): void {
    moveTo(this.plans()?.nativeElement);
  }

  /** Adds a plan and continues at its first field. */
  protected addPlan(): void {
    this.store.add();
    afterNextRender(
      () => {
        const forms = this.plans()?.nativeElement.querySelectorAll<HTMLElement>('app-plan-form');
        const added = forms?.[forms.length - 1];
        const field = added?.querySelector('input');
        // In the middle, so that the other plans and the labels above the columns are visible too.
        moveTo(added, { focus: field, block: 'center' });
        field?.select();
      },
      { injector: this.injector },
    );
  }
}

/** Scrolls to an element, and also continues there with the keyboard. */
function moveTo(
  element: HTMLElement | undefined,
  {
    focus = element,
    block = 'start',
  }: { focus?: HTMLElement | null; block?: ScrollLogicalPosition } = {},
): void {
  const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  focus?.focus({ preventScroll: true });
  // The movement shows that this is another place on the same page.
  element?.scrollIntoView({ block, behavior: isCalm ? 'auto' : 'smooth' });
}
