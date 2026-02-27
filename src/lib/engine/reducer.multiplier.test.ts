import { describe, it, expect } from "vitest";
import { applyAction } from "./reducer";
import { createInitialState } from "./init";
import type { GameState } from "./types";

describe("reducer - 3-6 player support", () => {
  it("creates game with 4 players and advances turn correctly", () => {
    const state = createInitialState(["p1", "p2", "p3", "p4"], () => 0.5) as GameState;
    expect(state.players).toHaveLength(4);
    expect(state.players[0].hand).toHaveLength(6);
    expect(state.players[1].hand).toHaveLength(6);
    expect(state.players[2].hand).toHaveLength(6);
    expect(state.players[3].hand).toHaveLength(6);
    expect(state.currentPlayerIndex).toBe(0);

    state.players[0].hand = ["1A"];
    state.phase = "place_tile";

    const { state: afterPlace } = applyAction(state, { type: "place_tile", tileId: "1A" }, "p1");
    expect(afterPlace.phase).toBe("found_chain");

    const { state: afterFound } = applyAction(afterPlace, { type: "found_chain", chainId: "worldwide" }, "p1");
    expect(afterFound.phase).toBe("buy_stock");

    const { state: afterSkip } = applyAction(afterFound, { type: "skip_buy" }, "p1");
    expect(afterSkip.phase).toBe("place_tile");
    expect(afterSkip.currentPlayerIndex).toBe(1);
  });

  it("creates game with 6 players", () => {
    const state = createInitialState(["a", "b", "c", "d", "e", "f"], () => 0.5) as GameState;
    expect(state.players).toHaveLength(6);
    expect(state.tileBag.length).toBe(108 - 6 * 6);
  });

  it("turn cycles through all players", () => {
    const state = createInitialState(["p1", "p2", "p3"], () => 0.5) as GameState;
    state.players[0].hand = ["1A"];
    state.phase = "place_tile";

    let s = state;
    for (let i = 0; i < 3; i++) {
      const { state: afterPlace } = applyAction(s, { type: "place_tile", tileId: "1A" }, s.players[s.currentPlayerIndex].userId);
      const { state: afterFound } = applyAction(afterPlace, { type: "found_chain", chainId: "worldwide" }, s.players[s.currentPlayerIndex].userId);
      const { state: afterSkip } = applyAction(afterFound, { type: "skip_buy" }, s.players[s.currentPlayerIndex].userId);
      s = afterSkip;
      s.players[s.currentPlayerIndex].hand.push("2A");
    }

    expect(s.currentPlayerIndex).toBe(0);
  });
});
