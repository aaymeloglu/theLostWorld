import { describe, it, expect } from 'vitest';
import { rollSingleDie, rollDice, type DiceRoll } from '../dice';

describe('rollSingleDie', () => {
  it('returns values between 1 and 6 over 100 iterations', () => {
    for (let i = 0; i < 100; i++) {
      const result = rollSingleDie();
      expect(result).toBeGreaterThanOrEqual(1);
      expect(result).toBeLessThanOrEqual(6);
      expect(Number.isInteger(result)).toBe(true);
    }
  });

  it('uses injectable random function', () => {
    expect(rollSingleDie(() => 0.0)).toBe(1);
    expect(rollSingleDie(() => 0.99)).toBe(6);
    expect(rollSingleDie(() => 0.5)).toBe(4);
  });
});

describe('rollDice', () => {
  it('returns two values each between 1 and 6 with sum 2-12 over 100 iterations', () => {
    for (let i = 0; i < 100; i++) {
      const [d1, d2] = rollDice();
      expect(d1).toBeGreaterThanOrEqual(1);
      expect(d1).toBeLessThanOrEqual(6);
      expect(d2).toBeGreaterThanOrEqual(1);
      expect(d2).toBeLessThanOrEqual(6);
      const sum = d1 + d2;
      expect(sum).toBeGreaterThanOrEqual(2);
      expect(sum).toBeLessThanOrEqual(12);
    }
  });

  it('uses injectable random: () => 0.0 gives [1, 1]', () => {
    const result: DiceRoll = rollDice(() => 0.0);
    expect(result).toEqual([1, 1]);
  });

  it('uses injectable random: () => 0.99 gives [6, 6]', () => {
    const result: DiceRoll = rollDice(() => 0.99);
    expect(result).toEqual([6, 6]);
  });

  it('uses injectable random: () => 0.5 gives [4, 4]', () => {
    const result: DiceRoll = rollDice(() => 0.5);
    expect(result).toEqual([4, 4]);
  });

  it('supports deterministic sequence from fixed array', () => {
    // Values map: 0.0->1, 0.99->6, 0.17->2, 0.84->6
    const values = [0.0, 0.99, 0.17, 0.84];
    let index = 0;
    const generator = () => values[index++];

    const result = rollDice(generator);
    expect(result).toEqual([1, 6]);

    const result2 = rollDice(generator);
    expect(result2).toEqual([2, 6]);
  });
});
