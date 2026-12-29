import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SimulationRun } from '../../domain/simulation';
import { Outcome } from '../../scenario/scenario';
import { parseNumber, ProbabilityCalculator } from './probability-calculator';

const outcomeWith = (...endValues: number[]) =>
  ({
    runsByEndValue: endValues.map(
      (endValue) => ({ endValue, annualizedReturn: endValue / 1000 - 1 }) as SimulationRun,
    ),
  }) as unknown as Outcome;

describe('ProbabilityCalculator', () => {
  let fixture: ComponentFixture<ProbabilityCalculator>;

  const inputs = () =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('input')] as HTMLInputElement[];
  const values = () => inputs().map(({ value }) => value);
  const enter = async (index: number, text: string) => {
    inputs()[index].value = text;
    inputs()[index].dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    fixture = TestBed.createComponent(ProbabilityCalculator);
    fixture.componentRef.setInput('outcome', outcomeWith(1000, 1100, 1200, 1300));
    await fixture.whenStable();
  });

  it('starts with the result that half of the simulations achieved', () => {
    expect(values()).toEqual(['50', '1200', '20.00']);
  });

  it('calculates the other values from each of the three inputs', async () => {
    await enter(0, '100');
    expect(values()).toEqual(['100', '1000', '0.00']);
    await enter(1, '1,250');
    expect(values()).toEqual(['25', '1,250', '30.00']);
    await enter(2, '5,5');
    expect(values()).toEqual(['75', '1100', '5,5']);
  });

  it('keeps the entered value when the simulation changes', async () => {
    await enter(1, '1250');
    fixture.componentRef.setInput('outcome', outcomeWith(1000, 2000));
    await fixture.whenStable();
    expect(values()).toEqual(['50', '1250', '100.00']);
  });

  it('explains why there is no answer', async () => {
    await enter(1, '9999');
    expect(values()).toEqual(['0', '9999', '']);
    expect(fixture.nativeElement.textContent).toContain('None of the simulations');

    await enter(0, 'abc');
    expect(inputs()[0].getAttribute('aria-invalid')).toBe('true');
    expect(fixture.nativeElement.textContent).toContain('from 1 to 100');
  });
});

describe('parseNumber', () => {
  it.each([
    ['7.5', 7.5],
    ['7,5', 7.5],
    ['-3', -3],
    ['1,500', 1500],
    ['1.500', 1500],
    ['1,234,567', 1234567],
    ['0.125', 0.125],
    ['', NaN],
    ['abc', NaN],
  ])('reads "%s" as %d', (text, expected) => {
    expect(parseNumber(text)).toBe(expected);
  });
});
