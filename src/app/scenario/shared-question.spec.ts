import { SharedQuestion } from './shared-question';

describe('SharedQuestion', () => {
  let question: SharedQuestion;

  beforeEach(() => (question = new SharedQuestion()));

  it('uses the entered return as the threshold, without rounding', () => {
    question.enter('5.25');
    expect(question.returnThreshold()).toBeCloseTo(0.0525, 10);
  });

  it('keeps the last threshold while the text is invalid or another question is asked', () => {
    question.enter('7');
    expect(question.returnThreshold()).toBe(0.07);
    question.enter('-');
    expect(question.question()).toBeUndefined();
    expect(question.returnThreshold()).toBe(0.07);

    question.kind.set('balance');
    question.enter('500');
    expect(question.returnThreshold()).toBe(0.07);
  });

  it('rounds a return that was clicked to a whole percentage', () => {
    question.askReturn(0.0349);
    expect(question.text()).toBe('3');
    question.askReturn(-0.001);
    expect(question.text()).toBe('0');
  });
});
