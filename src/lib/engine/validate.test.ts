import { describe, it, expect } from "vitest";
import { validateAction } from "./validate";
import { createInitialState } from "./init";
import type { GameState } from "./types";

function stateWithHand(playerIndex: number, tileId: string): GameState {
  const state = createInitialState(["p1", "p2"], () => 0.5) as GameState;
  state.players[playerIndex].hand = [tileId, "2A", "3A", "4A", "5A", "6A"];
  return state;
}

describe("validateAction", () => {
  it("rejects place_tile when not player's turn", () => {
    const state = stateWithHand(0, "1A");
    const result = validateAction(state, { type: "place_tile", tileId: "1A" }, "p2");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("turn");
  });

  it("accepts valid place_tile", () => {
    const state = stateWithHand(0, "1A");
    const result = validateAction(state, { type: "place_tile", tileId: "1A" }, "p1");
    expect(result.ok).toBe(true);
  });

  it("rejects place_tile when tile not in hand", () => {
    const state = stateWithHand(0, "1A");
    const result = validateAction(state, { type: "place_tile", tileId: "12I" }, "p1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("hand");
  });

  it("rejects place_tile when cell occupied", () => {
    const state = stateWithHand(0, "1A");
    state.board["1A"] = "worldwide";
    const result = validateAction(state, { type: "place_tile", tileId: "1A" }, "p1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("occupied");
  });

  it("accepts declare_end_game when conditions met", () => {
    const state = stateWithHand(0, "1A");
    state.phase = "buy_stock";
    state.chains = [
      { id: "worldwide", name: "Worldwide", color: "#D4AF37", size: 41, stockPrice: 4100, availableShares: 20, isSafe: true },
    ];
    const result = validateAction(state, { type: "declare_end_game" }, "p1");
    expect(result.ok).toBe(true);
  });

  it("rejects declare_end_game when conditions not met", () => {
    const state = stateWithHand(0, "1A");
    state.phase = "buy_stock";
    state.chains = [
      { id: "worldwide", name: "Worldwide", color: "#D4AF37", size: 5, stockPrice: 500, availableShares: 20, isSafe: false },
    ];
    const result = validateAction(state, { type: "declare_end_game" }, "p1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("End conditions");
  });

  it("rejects place_tile when all chains founded and tile would found new chain", () => {
    const state = stateWithHand(0, "12I");
    state.players[0].hand = ["12I", "2A", "3A", "4A", "5A", "6A"];
    state.chains = [
      { id: "worldwide", name: "Worldwide", color: "#D4AF37", size: 1, stockPrice: 100, availableShares: 25, isSafe: false },
      { id: "american", name: "American", color: "#E07850", size: 1, stockPrice: 100, availableShares: 25, isSafe: false },
      { id: "festival", name: "Festival", color: "#228B22", size: 1, stockPrice: 100, availableShares: 25, isSafe: false },
      { id: "imperial", name: "Imperial", color: "#8B4513", size: 1, stockPrice: 100, availableShares: 25, isSafe: false },
      { id: "continental", name: "Continental", color: "#4169E1", size: 1, stockPrice: 100, availableShares: 25, isSafe: false },
      { id: "tower", name: "Tower", color: "#DC143C", size: 1, stockPrice: 100, availableShares: 25, isSafe: false },
      { id: "luxor", name: "Luxor", color: "#FFD700", size: 1, stockPrice: 100, availableShares: 25, isSafe: false },
    ];
    const result = validateAction(state, { type: "place_tile", tileId: "12I" }, "p1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("All chains");
  });

  it("accepts merger_sell when resolving player (not currentPlayerIndex) acts", () => {
    const state = createInitialState(["p1", "p2", "p3"], () => 0.5) as GameState;
    state.phase = "merger";
    state.currentPlayerIndex = 0;
    state.mergerState = {
      mergemakerIndex: 0,
      mergedChainIds: ["tower", "continental"],
      survivorChainId: "tower",
      defunctChains: [{ chainId: "continental", size: 2, stockPrice: 200 }],
      currentDefunctIndex: 0,
      resolvingPlayerIndex: 2,
      survivingSharesAvailable: 0,
    };
    state.players[2].shares["continental"] = 3;
    state.chains = [
      { id: "tower", name: "Tower", color: "#DC143C", size: 5, stockPrice: 500, availableShares: 20, isSafe: false },
      { id: "continental", name: "Continental", color: "#4169E1", size: 2, stockPrice: 200, availableShares: 0, isSafe: false },
    ];
    const result = validateAction(state, { type: "merger_sell", defunctChainId: "continental", count: 3 }, "p3");
    expect(result.ok).toBe(true);
  });

  it("rejects place_tile when merging two safe chains", () => {
    const state = stateWithHand(0, "3A");
    state.board["1A"] = "worldwide";
    state.board["2A"] = "worldwide";
    state.board["4A"] = "american";
    state.board["5A"] = "american";
    state.chains = [
      { id: "worldwide", name: "Worldwide", color: "#D4AF37", size: 11, stockPrice: 1100, availableShares: 14, isSafe: true },
      { id: "american", name: "American", color: "#E07850", size: 11, stockPrice: 1100, availableShares: 14, isSafe: true },
    ];
    const result = validateAction(state, { type: "place_tile", tileId: "3A" }, "p1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("safe");
  });
});
