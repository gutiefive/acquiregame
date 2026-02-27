import { describe, it, expect } from "vitest";
import { applyAction, checkEndConditions } from "./reducer";
import { createInitialState } from "./init";
import type { GameState } from "./types";

describe("reducer - end game scoring", () => {
  it("final scores include cash, liquidation, and bonuses", () => {
    const state = createInitialState(["p1", "p2"], () => 0.5) as GameState;
    state.players[0].cash = 5000;
    state.players[0].shares = { worldwide: 5 };
    state.players[1].cash = 4000;
    state.players[1].shares = { worldwide: 3 };
    state.chains = [
      { id: "worldwide", name: "Worldwide", color: "#D4AF37", size: 41, stockPrice: 4100, availableShares: 17, isSafe: true },
    ];
    state.phase = "buy_stock";

    const { state: afterDeclare } = applyAction(state, { type: "declare_end_game" }, "p1");
    const { state: afterSkip } = applyAction(afterDeclare, { type: "skip_buy" }, "p1");

    expect(afterSkip.phase).toBe("finished");
    expect(afterSkip.finalScores).toHaveLength(2);

    const p1 = afterSkip.finalScores!.find((s) => s.userId === "p1")!;
    const p2 = afterSkip.finalScores!.find((s) => s.userId === "p2")!;

    expect(p1.cash).toBe(5000);
    expect(p1.liquidation).toBe(5 * 4100);
    expect(p1.total).toBe(p1.cash + p1.liquidation + p1.bonuses);

    expect(p2.cash).toBe(4000);
    expect(p2.liquidation).toBe(3 * 4100);
  });

  it("end conditions: 41+ tiles triggers", () => {
    const state = createInitialState(["p1"], () => 0.5) as GameState;
    state.chains = [
      { id: "worldwide", name: "Worldwide", color: "#D4AF37", size: 41, stockPrice: 4100, availableShares: 20, isSafe: true },
    ];
    expect(checkEndConditions(state)).toBe(true);
  });

  it("end conditions: all chains safe triggers", () => {
    const state = createInitialState(["p1"], () => 0.5) as GameState;
    state.chains = [
      { id: "worldwide", name: "Worldwide", color: "#D4AF37", size: 11, stockPrice: 1100, availableShares: 14, isSafe: true },
      { id: "american", name: "American", color: "#E07850", size: 12, stockPrice: 1200, availableShares: 13, isSafe: true },
    ];
    expect(checkEndConditions(state)).toBe(true);
  });

  it("end conditions: neither met returns false", () => {
    const state = createInitialState(["p1"], () => 0.5) as GameState;
    state.chains = [
      { id: "worldwide", name: "Worldwide", color: "#D4AF37", size: 5, stockPrice: 500, availableShares: 20, isSafe: false },
    ];
    expect(checkEndConditions(state)).toBe(false);
  });
});
