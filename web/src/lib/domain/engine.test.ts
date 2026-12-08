import { describe, expect, it } from "vitest";
import { createMatchRecord, emptyDelivery, reduce, replay, toPublic } from "./engine";
import type { DeliveryInput, MatchRecord } from "./types";

function match() {
  return createMatchRecord({
    id: "m1",
    publicId: "pub",
    scorerKey: "secret-scorer",
    teamA: "Titans XI",
    teamB: "Warriors XI",
    playersA: ["A. Sharma", "R. Patel", "C. Iyer"],
    playersB: ["D. Shah", "E. Khan"],
    rules: { oversPerInnings: 2, squadSize: 11 },
  });
}

function start(record = match(), batting: "A" | "B" = "A") {
  return reduce(record, { type: "START_INNINGS", batting });
}

function bowl(record: MatchRecord, delivery: Partial<DeliveryInput>) {
  return reduce(record, { type: "RECORD_DELIVERY", delivery: emptyDelivery(delivery) });
}

describe("scoring engine", () => {
  it("scores dots, singles and boundaries and rotates strike", () => {
    let record = start();
    const striker = replay(record).striker?.name;
    record = bowl(record, { batRuns: 0 });
    record = bowl(record, { batRuns: 1 });
    record = bowl(record, { batRuns: 2 });
    record = bowl(record, { batRuns: 3 });
    record = bowl(record, { batRuns: 4, boundary: "FOUR" });
    record = bowl(record, { batRuns: 6, boundary: "SIX" });
    const view = replay(record);
    expect(view.score).toMatchObject({ runs: 16, wickets: 0, legalBalls: 6, oversDisplay: "1.0" });
    const opener = view.current?.batters.find((batter) => batter.name === striker);
    expect(opener?.fours).toBe(1);
    expect(opener?.sixes).toBe(1);
    expect(view.status).toBe("LIVE");
    expect(view.promptBowler).toBe(true);
  });

  it("treats a wide as an extra and not a legal ball", () => {
    let record = start();
    const striker = replay(record).striker?.playerId;
    record = bowl(record, { extras: { wide: 1, noBall: 0, bye: 0, legBye: 0, penalty: 0 } });
    const view = replay(record);
    expect(view.score).toMatchObject({ runs: 1, legalBalls: 0, oversDisplay: "0.0" });
    expect(view.current?.extras.wide).toBe(1);
    expect(view.striker?.playerId).toBe(striker);
    expect(view.thisOver[0]?.label).toBe("Wd");
  });

  it("scores a no-ball boundary without using the penalty for strike", () => {
    let record = start();
    const striker = replay(record).striker?.playerId;
    record = bowl(record, {
      batRuns: 4,
      boundary: "FOUR",
      extras: { wide: 0, noBall: 1, bye: 0, legBye: 0, penalty: 0 },
    });
    const view = replay(record);
    expect(view.score).toMatchObject({ runs: 5, legalBalls: 0 });
    expect(view.striker?.runs).toBe(4);
    expect(view.striker?.playerId).toBe(striker);
    expect(view.freeHit).toBe(true);
    expect(view.bowler?.runs).toBe(5);
  });

  it("keeps the free hit after a wide and allows only a run out", () => {
    let record = start();
    record = bowl(record, { extras: { wide: 0, noBall: 1, bye: 0, legBye: 0, penalty: 0 } });
    record = bowl(record, { extras: { wide: 1, noBall: 0, bye: 0, legBye: 0, penalty: 0 } });
    expect(replay(record).freeHit).toBe(true);
    const strikerId = replay(record).striker?.playerId ?? "";
    expect(() =>
      bowl(record, {
        dismissal: { type: "BOWLED", playerId: strikerId },
      }),
    ).toThrow(/free hit/i);
    record = bowl(record, { batRuns: 1 });
    expect(replay(record).freeHit).toBe(false);
  });

  it("counts byes as team extras and a legal ball", () => {
    let record = start();
    const opener = replay(record).striker?.playerId;
    record = bowl(record, { extras: { wide: 0, noBall: 0, bye: 1, legBye: 0, penalty: 0 } });
    const view = replay(record);
    expect(view.score).toMatchObject({ runs: 1, legalBalls: 1 });
    expect(view.nonStriker?.playerId).toBe(opener);
    expect(view.nonStriker?.runs).toBe(0);
    expect(view.bowler?.runs).toBe(0);
    expect(view.current?.extras.bye).toBe(1);
  });

  it("ends the over and returns strike after a last-ball single", () => {
    let record = start();
    const opener = replay(record).striker?.name;
    for (let index = 0; index < 5; index += 1) record = bowl(record, { batRuns: 0 });
    record = bowl(record, { batRuns: 1 });
    expect(replay(record).striker?.name).toBe(opener);
    expect(replay(record).score.oversDisplay).toBe("1.0");
  });

  it("brings the next batter after a wicket and credits the bowler", () => {
    let record = start();
    const strikerId = replay(record).striker?.playerId ?? "";
    const bowler = replay(record).bowler?.name;
    record = bowl(record, { dismissal: { type: "BOWLED", playerId: strikerId } });
    const view = replay(record);
    expect(view.score).toMatchObject({ runs: 0, wickets: 1, legalBalls: 1 });
    expect(view.striker?.name).toBe("C. Iyer");
    expect(view.bowler?.name).toBe(bowler);
    expect(view.bowler?.wickets).toBe(1);
    expect(view.current?.fallOfWickets[0]?.score).toBe("0/1");
  });

  it("runs a single and runs out the original striker at the other end", () => {
    let record = start();
    const strikerId = replay(record).striker?.playerId ?? "";
    const nonStriker = replay(record).nonStriker?.name;
    record = bowl(record, { batRuns: 1, dismissal: { type: "RUN_OUT", playerId: strikerId } });
    const view = replay(record);
    expect(view.score).toMatchObject({ runs: 1, wickets: 1 });
    expect(view.striker?.name).toBe(nonStriker);
    expect(view.bowler?.wickets).toBe(0);
  });

  it("closes a chase when the target is reached", () => {
    let record = start();
    record = bowl(record, { batRuns: 6, boundary: "SIX" });
    record = reduce(record, { type: "END_INNINGS", reason: "done" });
    expect(replay(record).status).toBe("INNINGS_BREAK");
    record = reduce(record, { type: "START_INNINGS", batting: "B" });
    expect(replay(record).current?.target).toBe(7);
    record = bowl(record, { batRuns: 6, boundary: "SIX" });
    record = bowl(record, { batRuns: 1 });
    const view = replay(record);
    expect(view.status).toBe("COMPLETED");
    expect(view.result?.winner).toBe("B");
    expect(view.result?.text).toMatch(/Warriors XI won by/);
  });

  it("ties when both innings close on the same total", () => {
    let record = start();
    record = reduce(record, { type: "END_INNINGS" });
    record = reduce(record, { type: "START_INNINGS", batting: "B" });
    record = reduce(record, { type: "END_INNINGS", reason: "overs called" });
    const view = replay(record);
    expect(view.status).toBe("COMPLETED");
    expect(view.result?.winner).toBe("TIE");
  });

  it("undoes the winning ball and the result together", () => {
    let record = start();
    record = bowl(record, { batRuns: 1 });
    record = reduce(record, { type: "END_INNINGS" });
    record = reduce(record, { type: "START_INNINGS", batting: "B" });
    record = bowl(record, { batRuns: 2 });
    expect(replay(record).status).toBe("COMPLETED");
    record = reduce(record, { type: "UNDO" });
    const view = replay(record);
    expect(view.status).toBe("LIVE");
    expect(view.score.runs).toBe(0);
    expect(view.result).toBeNull();
  });

  it("rejects a duplicate-looking illegal wide and no-ball combination", () => {
    const record = start();
    expect(() =>
      bowl(record, { extras: { wide: 1, noBall: 1, bye: 0, legBye: 0, penalty: 0 } }),
    ).toThrow(/wide and a no-ball/i);
  });

  it("does not put secrets on the public score", () => {
    const record = start();
    const payload = JSON.stringify(toPublic(record));
    expect(payload).not.toContain("secret-scorer");
    expect(payload).not.toContain("receipts");
    expect(toPublic(record).teamA).toBe("Titans XI");
  });

  it("marks manual totals as partial and keeps them on the scoreboard", () => {
    let record = start();
    record = reduce(record, {
      type: "MANUAL_SCORE_ADJUSTMENT",
      runsDelta: 45,
      wicketsDelta: 2,
      reason: "Joined from a paper scorecard",
    });
    const view = replay(record);
    expect(view.score).toMatchObject({ runs: 45, wickets: 2 });
    expect(view.partial).toBe(true);
    expect(view.striker?.runs ?? 0).toBe(0);
  });
});
