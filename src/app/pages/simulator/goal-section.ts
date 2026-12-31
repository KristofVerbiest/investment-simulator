import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { MatButton } from '@angular/material/button';
import { ComparisonTable } from '../../scenario/comparison-table';
import { Goal } from '../../scenario/goal';
import { GoalInput } from '../../scenario/goal-input';
import { HistogramChart } from '../../scenario/histogram-chart';
import { ReturnsChart } from '../../scenario/returns-chart';
import {
  haveDifferentTiming,
  haveMixedInflation,
  highestBalance,
  ResultKind,
  Scenario,
} from '../../scenario/scenario';
import { ScenarioPicker } from '../../scenario/scenario-picker';
import { ScenarioStore } from '../../scenario/scenario-store';
import { GoalPicker } from './goal-picker';

/**
 * Asks whether the user has a goal, and then shows how often the plans reached it. Everything that
 * depends on the goal only appears after the user has chosen one.
 */
@Component({
  selector: 'app-goal-section',
  imports: [
    ComparisonTable,
    GoalInput,
    GoalPicker,
    HistogramChart,
    MatButton,
    ReturnsChart,
    ScenarioPicker,
  ],
  templateUrl: './goal-section.html',
  styleUrl: './goal-section.scss',
})
export class GoalSection {
  /** The user wants to compare the plans with a new one. */
  readonly addPlan = output<void>();
  /** The user wants to go back to the plans. */
  readonly changePlans = output<void>();

  protected readonly store = inject(ScenarioStore);
  private readonly injector = inject(Injector);
  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');
  /**
   * Where to continue with the keyboard when the content of this section is replaced. If there is
   * nothing to choose, that's the title.
   */
  private readonly next = viewChild<unknown, ElementRef<HTMLElement>>('next', { read: ElementRef });

  protected readonly isChoosing = signal(false);
  protected readonly initialKind = signal<ResultKind>('balance');

  protected readonly haveDifferentTiming = computed(() =>
    haveDifferentTiming(this.store.scenarios()),
  );
  protected readonly hasMixedInflation = computed(() => haveMixedInflation(this.store.scenarios()));
  /** The histogram has the same axis for every plan, so that the user can compare them. */
  protected readonly highestBalance = computed(() => highestBalance(this.store.scenarios()));

  protected readonly histogramTitles: Record<ResultKind, string> = {
    balance: 'How often did each final balance occur?',
    annualizedReturn: 'How often did each return occur?',
  };
  /** Stays open when the user changes the goal. */
  protected readonly showHistogram = signal(false);

  protected readonly datesTitle = 'Which times were good enough for my goal?';
  /** Stays open too. The chart is only created when the user opens its panel. */
  protected readonly showDates = signal(false);

  /** The scenario that the user wants to see in the histogram. */
  protected readonly inspected = signal<Scenario | undefined>(undefined);
  protected readonly inHistogram = computed(() => {
    const scenarios = this.store.scenarios();
    return scenarios.find((scenario) => scenario === this.inspected()) ?? scenarios.at(0);
  });

  protected setChoosing(isChoosing: boolean, initialKind: ResultKind = 'balance'): void {
    this.initialKind.set(initialKind);
    this.isChoosing.set(isChoosing);
    this.moveFocus();
  }

  protected choose(goal: Goal): void {
    this.store.goal.set(goal);
    this.setChoosing(false);
  }

  protected removeGoal(): void {
    this.store.goal.set(undefined);
    this.moveFocus();
  }

  /** The button that had the focus disappears. */
  private moveFocus(): void {
    afterNextRender(
      () => (this.next() ?? this.title()).nativeElement.focus({ preventScroll: true }),
      { injector: this.injector },
    );
  }
}
