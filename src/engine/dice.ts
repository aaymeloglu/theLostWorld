export type DiceRoll = [number, number];

export function rollSingleDie(random: () => number = Math.random): number {
  return Math.floor(random() * 6) + 1;
}

export function rollDice(random: () => number = Math.random): DiceRoll {
  return [rollSingleDie(random), rollSingleDie(random)];
}
