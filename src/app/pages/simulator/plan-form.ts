import { Component, computed, effect, inject, input, linkedSignal, untracked } from '@angular/core';
import { form, FormField, max, min, required, validate } from '@angular/forms/signals';
import { MatError, MatFormField, MatLabel, MatPrefix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';
import { DataSetId, MarketData } from '../../data/market-data';
import { Scenario } from '../../scenario/scenario';

export const MAX_HORIZON_YEARS = 40;

/** The values as they are being edited; an empty field is null. */
interface PlanFormModel {
  dataSetId: DataSetId;
  startSavings: number | null;
  monthlySavings: number | null;
  horizonYears: number | null;
}

/** Edits the settings of a scenario. Changes are applied immediately, as long as they are valid. */
@Component({
  selector: 'app-plan-form',
  imports: [FormField, MatError, MatFormField, MatInput, MatLabel, MatOption, MatPrefix, MatSelect],
  templateUrl: './plan-form.html',
  styleUrl: './plan-form.scss',
})
export class PlanForm {
  readonly scenario = input.required<Scenario>();

  protected readonly dataSets = computed(() => this.marketData.dataSets() ?? []);
  protected readonly isMonthly = computed(() => this.scenario().settings().kind === 'monthly');

  private readonly marketData = inject(MarketData);
  private readonly model = linkedSignal<PlanFormModel>(() => {
    const scenario = this.scenario();
    const { dataSetId, startSavings, monthlySavings, horizonYears } = untracked(scenario.settings);
    return { dataSetId, startSavings, monthlySavings, horizonYears };
  });

  protected readonly planForm = form(this.model, (path) => {
    required(path.startSavings, { message: 'Enter an amount.' });
    min(path.startSavings, 0, { message: "The amount can't be negative." });
    validate(path.startSavings, ({ value, valueOf }) =>
      value() === 0 && !valueOf(path.monthlySavings)
        ? { kind: 'nothingInvested', message: 'Invest more than 0.' }
        : undefined,
    );

    required(path.monthlySavings, { message: 'Enter an amount.' });
    min(path.monthlySavings, 0, { message: "The amount can't be negative." });

    required(path.horizonYears, { message: 'Enter a number of years.' });
    min(path.horizonYears, 1, { message: 'At least 1 year.' });
    max(path.horizonYears, MAX_HORIZON_YEARS, { message: `At most ${MAX_HORIZON_YEARS} years.` });
    validate(path.horizonYears, ({ value }) =>
      Number.isInteger(value() ?? 0)
        ? undefined
        : { kind: 'wholeNumber', message: 'Enter a whole number.' },
    );
  });

  readonly isValid = computed(() => this.planForm().valid());

  constructor() {
    effect(() => {
      const { dataSetId, startSavings, monthlySavings, horizonYears } = this.model();
      if (!this.isValid()) return;
      if (startSavings === null || monthlySavings === null || horizonYears === null) return;

      this.scenario().settings.update(({ kind }) => ({
        kind,
        dataSetId,
        startSavings,
        monthlySavings,
        horizonYears,
      }));
    });
  }
}
