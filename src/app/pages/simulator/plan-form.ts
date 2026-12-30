import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  untracked,
} from '@angular/core';
import { form, FormField, max, min, required, SchemaPath, validate } from '@angular/forms/signals';
import { MatIconButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatError, MatFormField, MatPrefix } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { formatNumber } from '../../core/format';
import { HelpIcon } from '../../core/help-icon';
import { parseAmount } from '../../core/parse';
import { Theme } from '../../core/theme';
import { Scenario } from '../../scenario/scenario';

export const MAX_HORIZON_YEARS = 40;

/** Explains the options; shown next to their labels. */
export const OPTION_HELP = {
  dividends:
    'Companies pay a part of their profit to their shareholders. Switch this on to use that money ' +
    'to buy more of the index every month. Without it, the results only follow the price.',
  inflation:
    'Money buys less over time. Switch this on to subtract inflation from the returns, so that the ' +
    "results are in today's money. The amounts that you invest are in today's money too, including " +
    'the later monthly savings.',
};

/** The values as they are being edited. Amounts are text, to be able to show thousands separators. */
interface PlanFormModel {
  withDividends: boolean;
  afterInflation: boolean;
  startSavings: string;
  monthlySavings: string;
  horizonYears: number | null;
}

/** Edits the settings of a scenario, on one row. Changes are applied immediately, as long as they are valid. */
@Component({
  selector: 'app-plan-form',
  imports: [
    FormField,
    HelpIcon,
    MatCheckbox,
    MatError,
    MatFormField,
    MatIcon,
    MatIconButton,
    MatInput,
    MatPrefix,
  ],
  templateUrl: './plan-form.html',
  styleUrl: './plan-form.scss',
})
export class PlanForm {
  readonly scenario = input.required<Scenario>();
  /** The position in the list, to tell the rows apart with a screen reader. */
  readonly number = input.required<number>();
  readonly canDuplicate = input(true);
  readonly duplicated = output<void>();
  readonly removed = output<void>();

  protected readonly help = OPTION_HELP;

  private readonly theme = inject(Theme);
  protected readonly color = computed(
    () => this.theme.chartPalette().series[this.scenario().colorSlot],
  );

  private readonly model = linkedSignal<PlanFormModel>(() => {
    const scenario = this.scenario();
    const { withDividends, afterInflation, startSavings, monthlySavings, horizonYears } = untracked(
      scenario.settings,
    );
    return {
      withDividends,
      afterInflation,
      startSavings: formatNumber(startSavings, 2),
      monthlySavings: formatNumber(monthlySavings, 2),
      horizonYears,
    };
  });

  protected readonly planForm = form(this.model, (path) => {
    validateAmount(path.startSavings);
    validate(path.startSavings, ({ value, valueOf }) =>
      parseAmount(value()) === 0 && parseAmount(valueOf(path.monthlySavings)) === 0
        ? { kind: 'nothingInvested', message: 'Invest more than 0.' }
        : undefined,
    );

    validateAmount(path.monthlySavings);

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
    effect(() => this.scenario().isOutdated.set(!this.isValid()));
    effect(() => {
      const { withDividends, afterInflation, startSavings, monthlySavings, horizonYears } =
        this.model();
      if (!this.isValid() || horizonYears === null) return;

      this.scenario().settings.set({
        withDividends,
        afterInflation,
        startSavings: parseAmount(startSavings),
        monthlySavings: parseAmount(monthlySavings),
        horizonYears,
      });
    });
  }

  /** Adds the thousands separators when the user is done; while typing, the cursor would jump. */
  protected formatAmount(field: 'startSavings' | 'monthlySavings'): void {
    const amount = parseAmount(this.model()[field]);
    if (!Number.isFinite(amount)) return;
    this.model.update((model) => ({ ...model, [field]: formatNumber(amount, 2) }));
  }
}

function validateAmount(path: SchemaPath<string>): void {
  validate(path, ({ value }) => {
    const amount = parseAmount(value());
    if (!Number.isFinite(amount)) return { kind: 'amount', message: 'Enter an amount.' };
    return amount < 0 ? { kind: 'negative', message: "The amount can't be negative." } : undefined;
  });
}
