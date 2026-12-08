import { describe, it, expect } from 'vitest';
import { tallyLanguages, tallyWithRest } from '../../src/lib/languages';

const mix = (...labels: string[]) => labels.map((label) => ({ label }));

describe('language tallies', () => {
  it('counts each app once per language, however many rows name it', () => {
    const tallies = tallyLanguages([mix('Swift', 'Rust', 'Rust'), mix('Rust'), mix('Swift')]);
    expect(tallies.map((t) => [t.label, t.count])).toEqual([
      ['Rust', 2],
      ['Swift', 2],
    ]);
  });

  it('counts an app that is mostly Swift and also Rust under both, not just the lead one', () => {
    const tallies = tallyLanguages([mix('Rust', 'Swift'), mix('Swift')]);
    const swift = tallies.find((t) => t.label === 'Swift');
    expect(swift?.count).toBe(2);
    expect(swift?.fraction).toBeCloseTo(2 / 3);
  });

  it('makes the fractions fill a bar of every tally', () => {
    const tallies = tallyLanguages([mix('Rust', 'Swift', 'Go'), mix('Python', 'Swift')]);
    const sum = tallies.reduce((total, tally) => total + tally.fraction, 0);
    expect(sum).toBeCloseTo(1);
  });

  it('orders by count and breaks ties by label so a render is stable', () => {
    const tallies = tallyLanguages([mix('Swift', 'Go', 'Rust'), mix('Rust')]);
    expect(tallies.map((t) => t.label)).toEqual(['Rust', 'Go', 'Swift']);
  });

  it('rolls the languages past the limit into one row that keeps the bar filled', () => {
    const tallies = tallyLanguages([
      mix('Swift'),
      mix('Rust'),
      mix('Go'),
      mix('Python'),
      mix('Lua'),
      mix('HTML'),
    ]);
    const shown = tallyWithRest(tallies, 4);
    expect(shown).toHaveLength(5);
    expect(shown.at(-1)?.label).toBe('more');
    expect(shown.at(-1)?.count).toBe(2);
    const sum = shown.reduce((total, tally) => total + tally.fraction, 0);
    expect(sum).toBeCloseTo(1);
  });

  it('leaves a short list alone', () => {
    const tallies = tallyLanguages([mix('Swift'), mix('Rust')]);
    expect(tallyWithRest(tallies, 5)).toEqual(tallies);
  });
});
