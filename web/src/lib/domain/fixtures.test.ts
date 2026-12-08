import { describe, expect, it } from "vitest";
import { knockout, roundRobin } from "./fixtures";
import { netRunRate } from "./standings";

describe("fixtures and standings", () => {
  it("creates every pair once in a round robin", () => {
    const fixtures = roundRobin(["A", "B", "C", "D"]);
    expect(fixtures).toHaveLength(6);
    const keys = fixtures.map((fixture) => [fixture.home, fixture.away].sort().join("-")).sort();
    expect(new Set(keys).size).toBe(6);
  });

  it("adds byes for an odd round robin without dropping a team", () => {
    const fixtures = roundRobin(["A", "B", "C"]);
    expect(fixtures).toHaveLength(3);
    const seen = new Set(fixtures.flatMap((fixture) => [fixture.home, fixture.away]));
    expect(seen).toEqual(new Set(["A", "B", "C"]));
  });

  it("builds a knockout with a bye and a final", () => {
    const fixtures = knockout(["A", "B", "C"]);
    expect(fixtures.filter((fixture) => fixture.round === 1)).toHaveLength(2);
    expect(fixtures.some((fixture) => fixture.note === "Bye")).toBe(true);
    expect(fixtures.some((fixture) => fixture.round === 2)).toBe(true);
  });

  it("calculates net run rate from aggregate overs", () => {
    const nrr = netRunRate(150, 20, 140, 20, 1);
    expect(nrr).toBeCloseTo(0.5);
  });
});
