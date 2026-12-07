import { crashPointFromRandom, multiplierAt } from "./crashMath";

test("crash point: instant crash below the house edge, grows with r, never below 1", () => {
  expect(crashPointFromRandom(0)).toBe(1);
  expect(crashPointFromRandom(0.5)).toBe(1.98);
  expect(crashPointFromRandom(0.99)).toBe(99);
  for (let i = 0; i < 1000; i++) expect(crashPointFromRandom(Math.random())).toBeGreaterThanOrEqual(1);
});

test("house edge: about 1% of expected return is kept", () => {
  // P(crash >= x) should be ~0.99/x, so a 2x target wins ~49.5% of rounds.
  let wins = 0;
  const n = 200000;
  for (let i = 0; i < n; i++) if (crashPointFromRandom(i / n) >= 2) wins++;
  expect(wins / n).toBeCloseTo(0.495, 2);
});

test("multiplier starts at 1x and is monotonic", () => {
  expect(multiplierAt(0)).toBe(1);
  expect(multiplierAt(11553)).toBeCloseTo(2, 1);
  expect(multiplierAt(20000)).toBeGreaterThan(multiplierAt(10000));
});
