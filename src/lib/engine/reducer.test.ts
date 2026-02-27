import { describe, it, expect } from "vitest";
import { applyAction, checkEndConditions } from "./reducer";
import { createInitialState } from "./init";
import type { GameState } from "./types";

describe("reducer - Phase 3", () => {
  it("founds a chain with correct price and shares", () => {
    const state = createInitialState(["p1", "p2"], () => 0.5) as GameState;
    state.players[0].hand = ["1A", "2A", "3A", "4A", "5A", "6A"];

    const { state: afterPlace } = applyAction(
      state,
      { type: "place_tile", tileId: "1A" },
      "p1"
    );
    expect(afterPlace.phase).toBe("found_chain");
    expect(afterPlace.pendingFoundTileId).toBe("1A");

    const { state: afterFound } = applyAction(
      afterPlace,
      { type: "found_chain", chainId: "worldwide" },
      "p1"
    );
    expect(afterFound.phase).toBe("buy_stock");
    expect(afterFound.chains).toHaveLength(1);
    expect(afterFound.chains[0].id).toBe("worldwide");
    expect(afterFound.chains[0].size).toBe(1);
    expect(afterFound.chains[0].stockPrice).toBe(100);
    expect(afterFound.chains[0].availableShares).toBe(25);
  });

  it("allows adding tiles to founding before choosing chain", () => {
    const state = createInitialState(["p1", "p2"], () => 0.5) as GameState;
    state.players[0].hand = ["1A", "2A", "3A"];
    state.board["1A"] = "founded";
    state.phase = "found_chain";
    state.pendingFoundTileId = "1A";

    const { state: afterAdd } = applyAction(
      state,
      { type: "place_tile", tileId: "2A" },
      "p1"
    );
    expect(afterAdd.phase).toBe("found_chain");
    expect(afterAdd.board["1A"]).toBe("founded");
    expect(afterAdd.board["2A"]).toBe("founded");
    expect(afterAdd.players[0].hand).not.toContain("2A");

    const { state: afterFound } = applyAction(
      afterAdd,
      { type: "found_chain", chainId: "worldwide" },
      "p1"
    );
    expect(afterFound.board["1A"]).toBe("worldwide");
    expect(afterFound.board["2A"]).toBe("worldwide");
    expect(afterFound.chains[0].size).toBe(2);
    expect(afterFound.chains[0].stockPrice).toBe(200);
  });

  it("grows a chain and updates price", () => {
    const state = createInitialState(["p1", "p2"], () => 0.5) as GameState;
    state.players[0].hand = ["1A", "2A"];
    state.board["1A"] = "worldwide";
    state.chains = [
      {
        id: "worldwide",
        name: "Worldwide",
        color: "#D4AF37",
        size: 1,
        stockPrice: 100,
        availableShares: 25,
        isSafe: false,
      },
    ];

    const { state: after } = applyAction(
      state,
      { type: "place_tile", tileId: "2A" },
      "p1"
    );
    expect(after.chains[0].size).toBe(2);
    expect(after.chains[0].stockPrice).toBe(200);
  });

  it("buy_stock deducts cash and adds shares", () => {
    const state = createInitialState(["p1", "p2"], () => 0.5) as GameState;
    state.players[0].hand = ["1A"];
    state.phase = "buy_stock";
    state.chains = [
      {
        id: "worldwide",
        name: "Worldwide",
        color: "#D4AF37",
        size: 2,
        stockPrice: 200,
        availableShares: 25,
        isSafe: false,
      },
    ];

    const { state: after } = applyAction(
      state,
      { type: "buy_stock", chainId: "worldwide", count: 2 },
      "p1"
    );
    expect(after.players[0].cash).toBe(5600);
    expect(after.players[0].shares.worldwide).toBe(2);
    expect(after.chains[0].availableShares).toBe(23);
    expect(after.phase).toBe("buy_stock");
    expect(after.stocksBoughtThisTurn).toBe(2);
  });

  it("skip_buy advances to draw_tile then next turn", () => {
    const state = createInitialState(["p1", "p2"], () => 0.5) as GameState;
    state.players[0].hand = ["1A"];
    state.phase = "buy_stock";
    state.tileBag = ["7A", "8A"];

    const { state: after } = applyAction(state, { type: "skip_buy" }, "p1");
    expect(after.phase).toBe("place_tile");
    expect(after.currentPlayerIndex).toBe(1);
    expect(after.players[0].hand).toContain("7A");
  });

  it("merger: largest chain survives when placing between two chains", () => {
    const state = createInitialState(["p1", "p2"], () => 0.5) as GameState;
    state.players[0].hand = ["3A"];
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

    const { state: after } = applyAction(state, { type: "place_tile", tileId: "3A" }, "p1");
    expect(after.phase).toBe("merger");
    expect(after.mergerState?.survivorChainId).toBe("american");
    expect(after.mergerState?.defunctChains).toHaveLength(1);
    expect(after.mergerState?.defunctChains[0].chainId).toBe("worldwide");
  });

  it("merger: trade and sell resolve shares", () => {
    const state = createInitialState(["p1", "p2"], () => 0.5) as GameState;
    state.players[0].hand = ["3A"];
    state.players[0].shares = { worldwide: 4 };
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

    const { state: afterPlace } = applyAction(state, { type: "place_tile", tileId: "3A" }, "p1");
    const { state: afterTrade } = applyAction(afterPlace, { type: "merger_trade", defunctChainId: "worldwide", count: 2 }, "p1");
    expect(afterTrade.players[0].shares.worldwide).toBe(2);
    expect(afterTrade.players[0].shares.american).toBe(1);

    const { state: afterSell } = applyAction(afterTrade, { type: "merger_sell", defunctChainId: "worldwide", count: 2 }, "p1");
    expect(afterSell.players[0].shares.worldwide).toBe(0);
    expect(afterSell.players[0].cash).toBe(6000 + 3000 + 400);
    expect(afterSell.phase).toBe("buy_stock");
    expect(afterSell.mergerState).toBeUndefined();
  });

  it("declare_end_game and final scoring", () => {
    const state = createInitialState(["p1", "p2"], () => 0.5) as GameState;
    state.players[0].hand = ["1A"];
    state.players[0].shares = { worldwide: 5 };
    state.players[1].shares = { worldwide: 3 };
    state.board["1A"] = "worldwide";
    state.board["2A"] = "worldwide";
    state.chains = [
      { id: "worldwide", name: "Worldwide", color: "#D4AF37", size: 41, stockPrice: 4100, availableShares: 20, isSafe: true },
    ];
    state.phase = "buy_stock";

    expect(checkEndConditions(state)).toBe(true);
    const { state: afterDeclare } = applyAction(state, { type: "declare_end_game" }, "p1");
    expect(afterDeclare.pendingEndGame).toBe(true);

    const { state: afterSkip } = applyAction(afterDeclare, { type: "skip_buy" }, "p1");
    expect(afterSkip.phase).toBe("finished");
    expect(afterSkip.finalScores).toBeDefined();
    expect(afterSkip.finalScores!.length).toBe(2);
    const p1Score = afterSkip.finalScores!.find((s) => s.userId === "p1")!;
    expect(p1Score.total).toBeGreaterThan(6000);
    expect(p1Score.liquidation).toBe(5 * 4100);
  });

  it("safe chain threshold at 11 tiles", () => {
    const state = createInitialState(["p1"], () => 0.5) as GameState;
    state.chains = [
      {
        id: "worldwide",
        name: "Worldwide",
        color: "#D4AF37",
        size: 10,
        stockPrice: 1000,
        availableShares: 15,
        isSafe: false,
      },
    ];
    state.board["1A"] = "worldwide";
    state.players[0].hand = ["2A"];
    state.phase = "place_tile";

    const { state: after } = applyAction(
      state,
      { type: "place_tile", tileId: "2A" },
      "p1"
    );
    expect(after.chains[0].size).toBe(11);
    expect(after.chains[0].isSafe).toBe(true);
  });
});
