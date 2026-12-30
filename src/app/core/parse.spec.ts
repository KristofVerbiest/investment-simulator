import { parseAmount, parseNumber } from './parse';

describe('parseNumber', () => {
  it.each([
    ['7.5', 7.5],
    ['7,5', 7.5],
    ['-3', -3],
    ['5.125', 5.125],
    ['5,125', 5.125],
    ['1,250.50', NaN],
    ['', NaN],
    ['abc', NaN],
  ])('reads "%s" as %d', (text, expected) => {
    expect(parseNumber(text)).toBe(expected);
  });
});

describe('parseAmount', () => {
  it.each([
    ['1500', 1500],
    ['1,500', 1500],
    ['1.500', 1500],
    ['1 500', 1500],
    ['1,234,567', 1234567],
    ['1,250.50', 1250.5],
    ['1.250,50', 1250.5],
    ['1,234,567.125', 1234567.125],
    ['7,5', 7.5],
    ['0.125', 0.125],
    ['-500', -500],
    ['-1,500', -1500],
    ['-1.250,50', -1250.5],
    ['− 1,500', -1500],
    ['-0', 0],
    ['--5', NaN],
    ['-', NaN],
    ['1,250,50', NaN],
    ['1,234.567.890', NaN],
    ['', NaN],
  ])('reads "%s" as %d', (text, expected) => {
    expect(parseAmount(text)).toBe(expected);
  });
});
