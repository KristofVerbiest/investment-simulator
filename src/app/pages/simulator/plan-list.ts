import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { HelpIcon } from '../../core/help-icon';
import { ScenarioStore } from '../../scenario/scenario-store';
import { OPTION_HELP, PlanForm } from './plan-form';

/**
 * The settings of all scenarios, with one row per scenario. The content is shown below them, next to
 * the button to add one.
 */
@Component({
  selector: 'app-plan-list',
  imports: [HelpIcon, MatButton, MatIcon, PlanForm],
  templateUrl: './plan-list.html',
  styleUrl: './plan-list.scss',
})
export class PlanList {
  protected readonly store = inject(ScenarioStore);
  protected readonly help = OPTION_HELP;
}
