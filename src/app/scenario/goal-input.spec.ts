import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GoalInput } from './goal-input';
import { createBalanceThreshold, createReturnThreshold, Threshold } from './threshold';

describe('GoalInput', () => {
  let fixture: ComponentFixture<GoalInput>;

  const element = () => fixture.nativeElement as HTMLElement;
  const input = () => element().querySelector('input') as HTMLInputElement;
  const show = async (kind: 'balance' | 'annualizedReturn', goal: Threshold) => {
    fixture = TestBed.createComponent(GoalInput);
    fixture.componentRef.setInput('kind', kind);
    fixture.componentRef.setInput('goal', goal);
    await fixture.whenStable();
  };
  const enter = async (text: string) => {
    input().value = text;
    input().dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };

  it('adds thousands separators when the user is done', async () => {
    const goal = createBalanceThreshold();
    await show('balance', goal);
    await enter('1250');
    expect(input().value).toBe('1250');
    expect(goal.value()).toBe(1250);

    input().dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(input().value).toBe('1,250');
  });

  it('explains what is wrong', async () => {
    await show('annualizedReturn', createReturnThreshold());
    expect(input().getAttribute('aria-invalid')).toBe('false');
    await enter('abc');
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(element().textContent).toContain('Enter a percentage.');
  });
});
