import { describe, it, expect } from "vitest";
import { applyAction } from "./reducer";
import { createInitialState } from "./init";
import type { GameState } from "./types";

function baseMergerState(): GameState {
  const state = createInitialState(["p1", "p2", "p3"], () => 0.5) as GameState;
  state.players[0].hand = ["3A"];
  state.players[0].shares = { worldwide: 4 };
  state.players[1].shares = { worldwide: 2 };
  state.players[2].shares = { worldwide: 1 };
  state.board["1A"] = "worldwide";
  state.board["2A"] = "worldwide";
  state.board["4A"] = "american";
  state.board["5A"] = "american";
  state.board["6A"] = "american";
  state.chains = [
    { id: "worldwide", name: "Worldwide", color: "#D4AF37", size: 2, stockPrice: 200, availableShares: 23, isSafe: false },
    { id: "american", name: "American", color: "#E07850", size: 3, stockPrice: 300, availableShares: 22, isSafe: false },
  ];
  state.phase = "place_tile";
  return state;
}

describe("reducer - merger resolution", () => {
  it("merger resolution cycles through all shareholders then completes", () => {
    const state = baseMergerState();
    const { state: afterPlace } = applyAction(state, { type: "place_tile", tileId: "3A" }, "p1");
    expect(afterPlace.phase).toBe("merger");
    expect(afterPlace.mergerState?.resolvingPlayerIndex).toBe(0);

    const { state: afterP1 } = applyAction(afterPlace, { type: "merger_sell", defunctChainId: "worldwide", count: 4 }, "p1");
    expect(afterP1.phase).toBe("merger");
    expect(afterP1.mergerState?.resolvingPlayerIndex).toBe(1);

    const { state: afterP2 } = applyAction(afterP1, { type: "merger_sell", defunctChainId: "worldwide", count: 2 }, "p2");
    expect(afterP2.phase).toBe("merger");
    expect(afterP2.mergerState?.resolvingPlayerIndex).toBe(2);

    const { state: afterP3 } = applyAction(afterP2, { type: "merger_sell", defunctChainId: "worldwide", count: 1 }, "p3");
    expect(afterP3.phase).toBe("buy_stock");
    expect(afterP3.mergerState).toBeUndefined();
    expect(afterP3.currentPlayerIndex).toBe(0);
  });

  it("merger_trade 2:1 converts defunct shares to survivor", () => {
    const state = baseMergerState();
    const { state: afterPlace } = applyAction(state, { type: "place_tile", tileId: "3A" }, "p1");
    const { state: afterTrade } = applyAction(afterPlace, { type: "merger_trade", defunctChainId: "worldwide", count: 4 }, "p1");

    expect(afterTrade.players[0].shares.worldwide).toBe(0);
    expect(afterTrade.players[0].shares.american).toBe(2);
    expect(afterTrade.chains.find((c) => c.id === "american")?.availableShares).toBe(20);
  });

  it("merger_sell pays correct cash", () => {
    const state = baseMergerState();
    const { state: afterPlace } = applyAction(state, { type: "place_tile", tileId: "3A" }, "p1");
    const beforeCash = afterPlace.players[0].cash;
    const { state: afterSell } = applyAction(afterPlace, { type: "merger_sell", defunctChainId: "worldwide", count: 4 }, "p1");

    expect(afterSell.players[0].shares.worldwide).toBe(0);
    expect(afterSell.players[0].cash).toBe(beforeCash + 4 * 200);
  });

  it("merger tie-breaker: mergemaker chooses survivor", () => {
    const state = createInitialState(["p1", "p2"], () => 0.5) as GameState;
    state.players[0].hand = ["3A"];
    state.board["1A"] = "worldwide";
    state.board["2A"] = "worldwide";
    state.board["4A"] = "american";
    state.board["5A"] = "american";
    state.chains = [
      { id: "worldwide", name: "Worldwide", color: "#D4AF37", size: 2, stockPrice: 200, availableShares: 23, isSafe: false },
      { id: "american", name: "American", color: "#E07850", size: 2, stockPrice: 200, availableShares: 23, isSafe: false },
    ];
    state.phase = "place_tile";

    const { state: afterPlace } = applyAction(state, { type: "place_tile", tileId: "3A" }, "p1");
    expect(afterPlace.mergerState?.survivorChainId).toBe(null);

    const { state: afterSurvivor } = applyAction(afterPlace, { type: "merger_survivor", survivorChainId: "american" }, "p1");
    expect(afterSurvivor.mergerState?.survivorChainId).toBe("american");
    expect(afterSurvivor.mergerState?.defunctChains.some((d) => d.chainId === "worldwide")).toBe(true);
  });
});
