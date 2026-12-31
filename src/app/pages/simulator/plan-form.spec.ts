import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MarketData } from '../../data/market-data';
import { Scenario } from '../../scenario/scenario';
import { PlanForm } from './plan-form';

const marketData = { dataSet: () => undefined } as unknown as MarketData;

describe('PlanForm', () => {
  let fixture: ComponentFixture<PlanForm>;
  let scenario: Scenario;

  const enter = async (index: number, text: string) => {
    const input = (fixture.nativeElement as HTMLElement).querySelectorAll('input')[index];
    input.value = text;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [{ provide: MarketData, useValue: marketData }] });
    scenario = new Scenario(
      {
        withDividends: true,
        afterInflation: false,
        startSavings: 1000,
        monthlySavings: 100,
        horizonYears: 10,
      },
      0,
      marketData,
    );
    fixture = TestBed.createComponent(PlanForm);
    fixture.componentRef.setInput('scenario', scenario);
    fixture.componentRef.setInput('number', 1);
    await fixture.whenStable();
  });

  it('applies valid changes immediately', async () => {
    await enter(1, '250.5');
    await enter(2, '25');
    expect(scenario.settings()).toMatchObject({ monthlySavings: 250.5, horizonYears: 25 });
  });

  it('applies the choices for dividends and inflation', async () => {
    const boxes = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>(
      'input[type=checkbox]',
    );
    expect([...boxes].map(({ checked }) => checked)).toEqual([true, false]);

    boxes[0].click();
    boxes[1].click();
    await fixture.whenStable();
    expect(scenario.settings()).toMatchObject({ withDividends: false, afterInflation: true });
  });

  it.each([
    ['0', 'At least 1 year.'],
    ['41', 'At most 40 years.'],
    ['2.5', 'Enter a whole number.'],
    ['', 'Enter a number of years.'],
  ])('rejects a horizon of "%s"', async (text, message) => {
    await enter(2, text);
    expect(fixture.componentInstance.isValid()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(message);
    expect(scenario.settings().horizonYears).toBe(10);
  });

  it('marks the results as outdated while the plan is invalid', async () => {
    expect(scenario.isOutdated()).toBe(false);
    await enter(2, '0');
    expect(scenario.isOutdated()).toBe(true);
    await enter(2, '12');
    expect(scenario.isOutdated()).toBe(false);
  });

  it('shows amounts with thousands separators', async () => {
    const amounts = () =>
      [...(fixture.nativeElement as HTMLElement).querySelectorAll('input')]
        .slice(0, 2)
        .map(({ value }) => value);
    expect(amounts()).toEqual(['1,000', '100']);

    await enter(0, '60000');
    await enter(1, '1,250.5');
    expect(amounts()).toEqual(['60,000', '1,250.5']);
    expect(scenario.settings()).toMatchObject({ startSavings: 60_000, monthlySavings: 1250.5 });
  });

  it.each([
    ['', 'Enter an amount.'],
    ['abc', 'Enter an amount.'],
    ['-1,500', "The amount can't be negative."],
  ])('rejects an amount of "%s"', async (text, message) => {
    await enter(0, text);
    expect(fixture.componentInstance.isValid()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(message);
    expect(scenario.settings().startSavings).toBe(1000);
  });

  it('requires that something is invested', async () => {
    await enter(0, '0');
    expect(fixture.componentInstance.isValid()).toBe(true);
    await enter(1, '0');
    expect(fixture.componentInstance.isValid()).toBe(false);
  });

  it('accepts a negative monthly amount, but only with a starting amount', async () => {
    await enter(1, '-1500');
    expect(scenario.settings().monthlySavings).toBe(-1500);
    expect(fixture.nativeElement.querySelectorAll('input')[1].value).toBe('-1,500');
    // Leaving the field again doesn't change the amount.
    await enter(1, '-1,500');
    expect(scenario.settings().monthlySavings).toBe(-1500);

    await enter(0, '0');
    expect(fixture.componentInstance.isValid()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Enter more than 0.');
  });

  it('can change the sign of the monthly amount', async () => {
    const element = fixture.nativeElement as HTMLElement;
    const click = async () => {
      element.querySelector<HTMLButtonElement>('.sign')!.click();
      await fixture.whenStable();
    };
    const value = () => element.querySelectorAll('input')[1].value;
    await enter(1, '1500');
    await click();
    expect(value()).toBe('-1,500');
    expect(scenario.settings().monthlySavings).toBe(-1500);
    await click();
    expect(value()).toBe('1,500');
    expect(scenario.settings().monthlySavings).toBe(1500);

    await enter(1, '\u2212 20');
    await click();
    expect(scenario.settings().monthlySavings).toBe(20);

    // Before the amount.
    await enter(1, '');
    await click();
    expect(value()).toBe('-');
  });

  it('offers to adjust withdrawals for inflation', async () => {
    const notice = () =>
      (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.notice button');
    expect(notice()).toBeNull();
    await enter(1, '-100');
    notice()!.click();
    await fixture.whenStable();
    expect(scenario.settings().afterInflation).toBe(true);
    expect(notice()).toBeNull();
  });

  it('only mentions the starting amount when nothing is added every month', async () => {
    expect(scenario.title()).toBe('$1,000 + $100 a month, 10 years, with dividends');
    await enter(1, '0');
    expect(scenario.title()).toBe('$1,000, 10 years, with dividends');
  });
});
