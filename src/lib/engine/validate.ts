import type { GameState, PlayerState, ChainId } from "./types";
import type { GameAction } from "./actions";
import { getAdjacentTiles, isValidTileId } from "./rules/board";
import { isSafeChain } from "./rules/pricing";

function getAdjacentChains(state: GameState, tileId: string): ChainId[] {
  const adjacent = getAdjacentTiles(tileId);
  const chains = new Set<ChainId>();
  for (const cell of adjacent) {
    const val = state.board[cell];
    if (val && val !== "founded") chains.add(val as ChainId);
  }
  return [...chains];
}

function isAdjacentToFounded(state: GameState, tileId: string): boolean {
  const adjacent = getAdjacentTiles(tileId);
  return adjacent.some((cell) => state.board[cell] === "founded");
}

function wouldMergeTwoSafeChains(state: GameState, adjacentChainIds: ChainId[]): boolean {
  const safeCount = adjacentChainIds.filter((id) => {
    const chain = state.chains.find((c) => c.id === id);
    return chain?.isSafe ?? false;
  }).length;
  return safeCount >= 2;
}

export type ValidationResult =
  | { ok: true }
  | { ok: false; error: string };

function getCurrentPlayer(state: GameState): PlayerState | undefined {
  return state.players[state.currentPlayerIndex];
}

/** During merger, the acting player is mergemaker (survivor choice) or resolving player (share resolution). */
function getActingPlayer(state: GameState): PlayerState | undefined {
  if (state.phase === "merger" && state.mergerState) {
    const ms = state.mergerState;
    if (ms.survivorChainId === null) {
      return state.players[ms.mergemakerIndex];
    }
    return state.players[ms.resolvingPlayerIndex];
  }
  return state.players[state.currentPlayerIndex];
}

function getChainsOnBoard(state: GameState): string[] {
  return state.chains.map((c) => c.id);
}

function getAvailableChainsForFounding(state: GameState): ChainId[] {
  const onBoard = new Set(state.chains.map((c) => c.id));
  return (["worldwide", "american", "festival", "imperial", "continental", "tower", "luxor"] as ChainId[]).filter(
    (id) => !onBoard.has(id)
  );
}

export function hasValidPlacement(state: GameState, playerId: string): boolean {
  const currentPlayer = getCurrentPlayer(state);
  if (!currentPlayer || currentPlayer.userId !== playerId || state.phase !== "place_tile") return false;
  const availableToFound = getAvailableChainsForFounding(state);
  for (const tileId of currentPlayer.hand) {
    if (state.board[tileId]) continue;
    const adjacent = getAdjacentChains(state, tileId);
    if (adjacent.length >= 2 && wouldMergeTwoSafeChains(state, adjacent)) continue;
    if (adjacent.length === 0 && availableToFound.length === 0) continue;
    return true;
  }
  return false;
}

export function validateAction(
  state: GameState,
  action: GameAction,
  playerId: string
): ValidationResult {
  const actingPlayer = getActingPlayer(state);
  if (!actingPlayer || actingPlayer.userId !== playerId) {
    return { ok: false, error: "Not your turn" };
  }

  const currentPlayer = getCurrentPlayer(state);

  switch (action.type) {
    case "place_tile": {
      const canPlaceDuringFoundChain =
        state.phase === "found_chain" &&
        state.pendingFoundTileId &&
        currentPlayer.hand.includes(action.tileId) &&
        !state.board[action.tileId] &&
        isAdjacentToFounded(state, action.tileId) &&
        getAdjacentChains(state, action.tileId).length === 0;

      if (state.phase !== "place_tile" && !canPlaceDuringFoundChain) {
        return { ok: false, error: "Cannot place tile in current phase" };
      }
      if (!isValidTileId(action.tileId)) {
        return { ok: false, error: "Invalid tile ID" };
      }
      if (!currentPlayer.hand.includes(action.tileId)) {
        return { ok: false, error: "Tile not in hand" };
      }
      if (state.board[action.tileId]) {
        return { ok: false, error: "Cell already occupied" };
      }
      const adjacentChains = getAdjacentChains(state, action.tileId);
      const availableToFound = getAvailableChainsForFounding(state);
      if (adjacentChains.length === 0 && availableToFound.length === 0) {
        return {
          ok: false,
          error: "All chains are on the board — place your tile next to an existing chain",
        };
      }
      if (adjacentChains.length >= 2 && wouldMergeTwoSafeChains(state, adjacentChains)) {
        return { ok: false, error: "Cannot merge two safe corporations - pick a different tile" };
      }
      return { ok: true };
    }

    case "found_chain": {
      if (state.phase !== "found_chain") {
        return { ok: false, error: "Cannot found chain in current phase" };
      }
      const available = getAvailableChainsForFounding(state);
      if (!available.includes(action.chainId)) {
        return { ok: false, error: "Chain already on board" };
      }
      return { ok: true };
    }

    case "cancel_found": {
      if (state.phase !== "found_chain") {
        return { ok: false, error: "Nothing to cancel" };
      }
      if (!state.pendingFoundTileId) {
        return { ok: false, error: "No pending placement" };
      }
      return { ok: true };
    }

    case "buy_stock": {
      if (state.phase !== "buy_stock") {
        return { ok: false, error: "Cannot buy stock in current phase" };
      }
      const bought = state.stocksBoughtThisTurn ?? 0;
      if (bought + action.count > 3) {
        return { ok: false, error: "Can only buy 3 shares per turn" };
      }
      const chain = state.chains.find((c) => c.id === action.chainId);
      if (!chain) {
        return { ok: false, error: "Chain not found" };
      }
      if (chain.availableShares < action.count) {
        return { ok: false, error: "Not enough shares available" };
      }
      const cost = chain.stockPrice * action.count;
      if (currentPlayer.cash < cost) {
        return { ok: false, error: "Not enough cash" };
      }
      return { ok: true };
    }

    case "skip_buy": {
      if (state.phase !== "buy_stock") {
        return { ok: false, error: "Cannot skip in current phase" };
      }
      return { ok: true };
    }

    case "discard_tile": {
      if (state.phase !== "place_tile") {
        return { ok: false, error: "Can only discard during placement phase" };
      }
      if (hasValidPlacement(state, playerId)) {
        return { ok: false, error: "You have a valid placement — place a tile instead" };
      }
      if (!currentPlayer.hand.includes(action.tileId)) {
        return { ok: false, error: "Tile not in hand" };
      }
      if (state.board[action.tileId]) {
        return { ok: false, error: "Cannot discard a tile that is on the board" };
      }
      return { ok: true };
    }

    case "declare_end_game": {
      if (state.phase !== "buy_stock" && state.phase !== "place_tile") {
        return { ok: false, error: "Can only declare end game during your turn" };
      }
      if (state.chains.length === 0) {
        return { ok: false, error: "No chains on board" };
      }
      const has41Plus = state.chains.some((c) => c.size >= 41);
      const allSafe = state.chains.every((c) => c.isSafe);
      if (!has41Plus && !allSafe) {
        return { ok: false, error: "End conditions not met (need 41+ tiles or all chains safe)" };
      }
      return { ok: true };
    }

    case "merger_survivor": {
      if (state.phase !== "merger" || !state.mergerState) {
        return { ok: false, error: "Cannot choose survivor in current phase" };
      }
      const mergemaker = state.players[state.mergerState.mergemakerIndex];
      if (!mergemaker || mergemaker.userId !== playerId) {
        return { ok: false, error: "Only mergemaker chooses survivor" };
      }
      const { mergedChainIds, survivorChainId } = state.mergerState;
      if (survivorChainId !== null) {
        return { ok: false, error: "Survivor already chosen" };
      }
      const maxSize = Math.max(
        ...mergedChainIds.map((id) => state.chains.find((c) => c.id === id)?.size ?? 0)
      );
      const tiedOptions = mergedChainIds.filter(
        (id) => (state.chains.find((c) => c.id === id)?.size ?? 0) === maxSize
      );
      if (!tiedOptions.includes(action.survivorChainId)) {
        return { ok: false, error: "Must choose one of the tied chains" };
      }
      return { ok: true };
    }

    case "merger_trade": {
      if (state.phase !== "merger" || !state.mergerState) {
        return { ok: false, error: "Cannot trade in current phase" };
      }
      const ms = state.mergerState;
      if (ms.survivorChainId === null) {
        return { ok: false, error: "Choose survivor first" };
      }
      const defunct = ms.defunctChains[ms.currentDefunctIndex];
      if (!defunct || defunct.chainId !== action.defunctChainId) {
        return { ok: false, error: "Invalid defunct chain" };
      }
      const resolvingPlayer = state.players[ms.resolvingPlayerIndex];
      if (!resolvingPlayer || resolvingPlayer.userId !== playerId) {
        return { ok: false, error: "Not your turn to resolve shares" };
      }
      const myShares = resolvingPlayer.shares[action.defunctChainId] ?? 0;
      if (action.count < 1 || action.count > myShares) {
        return { ok: false, error: "Invalid trade count" };
      }
      if (action.count % 2 !== 0) {
        return { ok: false, error: "Must trade in pairs (2:1)" };
      }
      const sharesReceived = action.count / 2;
      if (sharesReceived > ms.survivingSharesAvailable) {
        return { ok: false, error: "Not enough surviving shares available" };
      }
      return { ok: true };
    }

    case "merger_sell": {
      if (state.phase !== "merger" || !state.mergerState) {
        return { ok: false, error: "Cannot sell in current phase" };
      }
      const ms = state.mergerState;
      if (ms.survivorChainId === null) {
        return { ok: false, error: "Choose survivor first" };
      }
      const defunct = ms.defunctChains[ms.currentDefunctIndex];
      if (!defunct || defunct.chainId !== action.defunctChainId) {
        return { ok: false, error: "Invalid defunct chain" };
      }
      const resolvingPlayer = state.players[ms.resolvingPlayerIndex];
      if (!resolvingPlayer || resolvingPlayer.userId !== playerId) {
        return { ok: false, error: "Not your turn to resolve shares" };
      }
      const myShares = resolvingPlayer.shares[action.defunctChainId] ?? 0;
      if (action.count < 1 || action.count > myShares) {
        return { ok: false, error: "Invalid sell count" };
      }
      return { ok: true };
    }

    case "merger_keep": {
      if (state.phase !== "merger" || !state.mergerState) {
        return { ok: false, error: "Cannot keep in current phase" };
      }
      const ms = state.mergerState;
      if (ms.survivorChainId === null) {
        return { ok: false, error: "Choose survivor first" };
      }
      const defunct = ms.defunctChains[ms.currentDefunctIndex];
      if (!defunct || defunct.chainId !== action.defunctChainId) {
        return { ok: false, error: "Invalid defunct chain" };
      }
      const resolvingPlayer = state.players[ms.resolvingPlayerIndex];
      if (!resolvingPlayer || resolvingPlayer.userId !== playerId) {
        return { ok: false, error: "Not your turn to resolve shares" };
      }
      return { ok: true };
    }

    default: {
      const _: never = action;
      return { ok: false, error: "Unknown action" };
    }
  }
}
