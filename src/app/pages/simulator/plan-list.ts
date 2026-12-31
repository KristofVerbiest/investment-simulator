import { Component, inject, output, viewChildren } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { HelpIcon } from '../../core/help-icon';
import { ScenarioStore } from '../../scenario/scenario-store';
import { OPTION_HELP, PlanForm } from './plan-form';

/** The settings of all scenarios, with one row per scenario. */
@Component({
  selector: 'app-plan-list',
  imports: [HelpIcon, MatButton, MatIcon, PlanForm],
  templateUrl: './plan-list.html',
  styleUrl: './plan-list.scss',
})
export class PlanList {
  /** The user wants to see the results, and all plans are valid. */
  readonly resultsRequested = output<void>();

  protected readonly store = inject(ScenarioStore);
  protected readonly help = OPTION_HELP;
  private readonly forms = viewChildren(PlanForm);

  /** Goes to the first mistake instead, if there is one. */
  protected requestResults(): void {
    const invalid = this.forms().find((form) => !form.isValid());
    if (invalid) invalid.showFirstError();
    else this.resultsRequested.emit();
  }
}
