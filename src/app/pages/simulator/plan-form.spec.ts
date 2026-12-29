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

  it('requires that something is invested', async () => {
    await enter(0, '0');
    expect(fixture.componentInstance.isValid()).toBe(true);
    await enter(1, '0');
    expect(fixture.componentInstance.isValid()).toBe(false);
  });

  it('turns savings into a lump sum when nothing is added every month', async () => {
    expect(scenario.title()).toBe('$1,000 + $100 a month, 10 years, with dividends');
    await enter(1, '0');
    expect(scenario.title()).toBe('Lump sum of $1,000, 10 years, with dividends');
  });
});
