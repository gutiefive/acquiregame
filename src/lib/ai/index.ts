/**
 * Simple AI opponent for Acquire.
 * Makes heuristic-based decisions for all game actions.
 */

import type { GameState, ChainId } from "@/lib/engine/types";
import type { GameAction } from "@/lib/engine/actions";
import { getAdjacentTiles } from "@/lib/engine/rules/board";
import { validateAction, hasValidPlacement } from "@/lib/engine/validate";

const AI_USER_PREFIX = "ai-bot-";

export function isAIPlayer(userId: string): boolean {
  return userId.startsWith(AI_USER_PREFIX);
}

function getAdjacentChains(state: GameState, tileId: string): ChainId[] {
  const adjacent = getAdjacentTiles(tileId);
  const chains = new Set<ChainId>();
  for (const cell of adjacent) {
    const val = state.board[cell];
    if (val && val !== "founded") chains.add(val as ChainId);
  }
  return [...chains];
}

function wouldMergeTwoSafe(state: GameState, adjacentChains: ChainId[]): boolean {
  const safeCount = adjacentChains.filter((id) => {
    const c = state.chains.find((ch) => ch.id === id);
    return c?.isSafe ?? false;
  }).length;
  return safeCount >= 2;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

function getActingPlayer(state: GameState) {
  if (state.phase === "merger" && state.mergerState) {
    return state.players[state.mergerState.resolvingPlayerIndex];
  }
  return state.players[state.currentPlayerIndex];
}

export function getAIAction(state: GameState, playerId: string): GameAction | null {
  const currentPlayer = getActingPlayer(state);
  if (!currentPlayer || currentPlayer.userId !== playerId) return null;

  if (state.phase === "finished") return null;

  if (state.phase === "place_tile") {
    const onBoard = new Set(state.chains.map((c) => c.id));
    const availableToFound = (["worldwide", "american", "festival", "imperial", "continental", "tower", "luxor"] as ChainId[]).filter(
      (id) => !onBoard.has(id)
    );
    const hand = currentPlayer.hand;
    const validMoves: { tileId: string; cellId: string }[] = [];
    for (const tileId of hand) {
      if (state.board[tileId]) continue;
      const adjacent = getAdjacentChains(state, tileId);
      if (adjacent.length >= 2 && wouldMergeTwoSafe(state, adjacent)) continue;
      if (adjacent.length === 0 && availableToFound.length === 0) continue;
      validMoves.push({ tileId, cellId: tileId });
    }
    if (validMoves.length === 0) {
      if (!hasValidPlacement(state, playerId) && hand.length > 0) {
        return { type: "discard_tile", tileId: pickRandom(hand) };
      }
      return null;
    }
    const move = pickRandom(validMoves);
    return { type: "place_tile", tileId: move.tileId };
  }

  if (state.phase === "found_chain") {
    const onBoard = new Set(state.chains.map((c) => c.id));
    const available = (["worldwide", "american", "festival", "imperial", "continental", "tower", "luxor"] as ChainId[]).filter(
      (id) => !onBoard.has(id)
    );
    if (available.length === 0) return null;
    return { type: "found_chain", chainId: pickRandom(available) };
  }

  if (state.phase === "buy_stock") {
    if (checkEndConditions(state)) {
      return { type: "declare_end_game" };
    }
    const bought = state.stocksBoughtThisTurn ?? 0;
    const remaining = 3 - bought;
    if (remaining <= 0) return { type: "skip_buy" };
    const affordable = state.chains.filter(
      (c) => c.availableShares > 0 && c.stockPrice > 0 && currentPlayer.cash >= c.stockPrice
    );
    if (affordable.length === 0) return { type: "skip_buy" };
    const sorted = [...affordable].sort(
      (a, b) => (b.stockPrice * (currentPlayer.shares[b.id] ?? 0)) - (a.stockPrice * (currentPlayer.shares[a.id] ?? 0))
    );
    const chain = sorted[0]!;
    const maxAfford = Math.min(remaining, Math.floor(currentPlayer.cash / chain.stockPrice), chain.availableShares);
    if (maxAfford <= 0) return { type: "skip_buy" };
    const count = Math.min(maxAfford, Math.random() < 0.15 ? 0 : 1 + Math.floor(Math.random() * 2));
    if (count <= 0) return { type: "skip_buy" };
    return { type: "buy_stock", chainId: chain.id, count };
  }

  if (state.phase === "merger") {
    const ms = state.mergerState!;
    if (ms.survivorChainId === null) {
      const maxSize = Math.max(...ms.mergedChainIds.map((id) => state.chains.find((c) => c.id === id)?.size ?? 0));
      const tied = ms.mergedChainIds.filter((id) => (state.chains.find((c) => c.id === id)?.size ?? 0) === maxSize);
      const best = tied.reduce((best, id) => {
        const myShares = currentPlayer.shares[id] ?? 0;
        const bestShares = currentPlayer.shares[best] ?? 0;
        return myShares >= bestShares ? id : best;
      }, tied[0]!);
      return { type: "merger_survivor", survivorChainId: best };
    }
    const defunct = ms.defunctChains[ms.currentDefunctIndex];
    if (!defunct) return null;
    const myShares = currentPlayer.shares[defunct.chainId] ?? 0;
    if (myShares <= 0) return { type: "merger_keep", defunctChainId: defunct.chainId };
    const survivorId = ms.survivorChainId!;
    const canTrade =
      ms.survivingSharesAvailable > 0 &&
      Math.floor(myShares / 2) <= ms.survivingSharesAvailable &&
      myShares >= 2;
    if (canTrade && (currentPlayer.shares[survivorId] ?? 0) < 10) {
      const tradeCount = Math.floor(myShares / 2) * 2;
      return { type: "merger_trade", defunctChainId: defunct.chainId, count: Math.min(tradeCount, 6) };
    }
    if (myShares > 0) {
      return { type: "merger_sell", defunctChainId: defunct.chainId, count: myShares };
    }
    return { type: "merger_keep", defunctChainId: defunct.chainId };
  }

  return null;
}

function checkEndConditions(state: GameState): boolean {
  if (state.chains.length === 0) return false;
  return state.chains.some((c) => c.size >= 41) || state.chains.every((c) => c.isSafe);
}

export function getValidatedAIAction(state: GameState, playerId: string): GameAction | null {
  const action = getAIAction(state, playerId);
  if (!action) return null;
  const result = validateAction(state, action, playerId);
  return result.ok ? action : null;
}
