import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { ScenarioStore } from '../../scenario/scenario-store';
import { PlanForm } from './plan-form';

/** The settings of all scenarios, with one row per scenario. */
@Component({
  selector: 'app-plan-list',
  imports: [MatButton, MatIcon, PlanForm],
  templateUrl: './plan-list.html',
  styleUrl: './plan-list.scss',
})
export class PlanList {
  protected readonly store = inject(ScenarioStore);
}
