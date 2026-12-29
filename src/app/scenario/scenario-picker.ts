import { Component, computed, inject, input, output } from '@angular/core';
import { Theme } from '../core/theme';
import { Scenario } from './scenario';
import { nameScenarios } from './scenario-names';

/** Buttons with the names of the scenarios, to choose the one that a chart shows in detail. */
@Component({
  selector: 'app-scenario-picker',
  template: `
    @for (item of items(); track item.scenario) {
      <button
        type="button"
        [attr.aria-pressed]="item.scenario === selected()"
        (click)="picked.emit(item.scenario)"
      >
        <span class="key" [style.background-color]="item.color"></span>
        {{ item.name }}
      </button>
    }
  `,
  styleUrl: './scenario-picker.scss',
  host: { role: 'group' },
})
export class ScenarioPicker {
  readonly scenarios = input.required<readonly Scenario[]>();
  readonly selected = input<Scenario>();
  readonly picked = output<Scenario>();

  private readonly theme = inject(Theme);

  protected readonly items = computed(() => {
    const names = nameScenarios(this.scenarios());
    const colors = this.theme.chartPalette().series;
    return this.scenarios().map((scenario) => ({
      scenario,
      name: names.get(scenario),
      color: colors[scenario.colorSlot],
    }));
  });
}
