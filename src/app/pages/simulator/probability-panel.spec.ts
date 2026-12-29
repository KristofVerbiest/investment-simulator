import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SimulationRun } from '../../domain/simulation';
import { Outcome, Scenario } from '../../scenario/scenario';
import { SharedQuestion } from '../../scenario/shared-question';
import { ProbabilityPanel } from './probability-panel';

const scenarioWith = (id: string, ...endValues: number[]) => {
  const runsByEndValue = endValues.map(
    (endValue) => ({ endValue, annualizedReturn: endValue / 1000 - 1 }) as SimulationRun,
  );
  return {
    id,
    colorSlot: 0,
    title: signal(id),
    settings: signal({ startSavings: 1000, monthlySavings: 0, horizonYears: endValues.length }),
    isOutdated: signal(false),
    outcome: signal({ runsByEndValue } as unknown as Outcome),
  } as unknown as Scenario;
};

describe('ProbabilityPanel', () => {
  let fixture: ComponentFixture<ProbabilityPanel>;
  let question: SharedQuestion;

  const element = () => fixture.nativeElement as HTMLElement;
  const input = () => element().querySelector('input') as HTMLInputElement;
  const answers = () =>
    [...element().querySelectorAll('.answer')].map(({ textContent }) => textContent?.trim());
  const select = async (kind: string) => {
    const list = element().querySelector('select') as HTMLSelectElement;
    list.value = kind;
    list.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  };
  const enter = async (text: string) => {
    input().value = text;
    input().dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    question = new SharedQuestion();
    fixture = TestBed.createComponent(ProbabilityPanel);
    fixture.componentRef.setInput('question', question);
    fixture.componentRef.setInput('scenarios', [
      scenarioWith('first', 1000, 1100, 1200, 1300),
      scenarioWith('second', 1000, 2000),
    ]);
    await fixture.whenStable();
  });

  it('answers how often a return was achieved, for every scenario', async () => {
    expect(input().value).toBe('5');
    expect(answers()).toEqual(['75.0%', '50.0%']);
    await enter('12,5');
    expect(answers()).toEqual(['50.0%', '50.0%']);
  });

  it('answers how often a balance was achieved', async () => {
    await select('balance');
    await enter('1,250.50');
    expect(answers()).toEqual(['25.0%', '50.0%']);
    await enter('9999');
    expect(answers()).toEqual(['0.0%', '0.0%']);
  });

  it('answers which result was achieved with a probability', async () => {
    await select('probability');
    await enter('50');
    expect(answers()).toEqual(['≥ 20.0% or $1,200', '≥ 100.0% or $2,000']);
  });

  it('keeps the number of every kind of question', async () => {
    await enter('7');
    await select('balance');
    await enter('1500');
    await select('annualizedReturn');
    expect(input().value).toBe('7');
    await select('balance');
    expect(input().value).toBe('1500');
  });

  it('adds thousands separators to the balance when the user is done', async () => {
    await select('balance');
    await enter('1250');
    expect(input().value).toBe('1250');
    input().dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(input().value).toBe('1,250');
  });

  it.each([
    ['annualizedReturn', 'abc', 'Enter a percentage.'],
    ['balance', '0', 'Enter an amount of more than 0.'],
    ['probability', '101', 'from 1 to 100'],
  ])('explains why a question about the %s has no answer', async (kind, text, message) => {
    await select(kind);
    await enter(text);
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(element().textContent).toContain(message);
    expect(answers()).toEqual(['–', '–']);
  });

  it('follows a click in a histogram', async () => {
    await select('balance');
    question.askReturn(0.15);
    await fixture.whenStable();
    expect(element().querySelector('select')?.value).toBe('annualizedReturn');
    expect(input().value).toBe('15');
    expect(answers()).toEqual(['50.0%', '50.0%']);
  });
});
