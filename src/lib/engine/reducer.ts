import type { GameState, Chain, ChainId, DefunctChainInfo, PlayerFinalScore } from "./types";
import type { GameAction } from "./actions";
import { CHAIN_INFO } from "./types";
import { getAdjacentTiles } from "./rules/board";
import { getStockPrice, isSafeChain, getMajorityBonus, getMinorityBonus } from "./rules/pricing";
import { drawTiles } from "./rules/tiles";

export type GameEvent = {
  type: string;
  payload?: unknown;
};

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

function getConnectedFoundedTiles(state: GameState, startTileId: string): string[] {
  const result: string[] = [];
  const visited = new Set<string>();
  const queue = [startTileId];
  while (queue.length > 0) {
    const tileId = queue.shift()!;
    if (visited.has(tileId)) continue;
    if (state.board[tileId] !== "founded") continue;
    visited.add(tileId);
    result.push(tileId);
    for (const adj of getAdjacentTiles(tileId)) {
      if (state.board[adj] === "founded" && !visited.has(adj)) queue.push(adj);
    }
  }
  return result;
}

function buildDefunctChains(state: GameState, mergedIds: ChainId[], survivorId: ChainId): DefunctChainInfo[] {
  return mergedIds
    .filter((id) => id !== survivorId)
    .map((id) => {
      const c = state.chains.find((ch) => ch.id === id)!;
      return { chainId: id, size: c.size, stockPrice: c.stockPrice };
    })
    .sort((a, b) => b.size - a.size);
}

function advanceMergerResolution(state: GameState, events: GameEvent[]): void {
  const ms = state.mergerState!;
  const defunct = ms.defunctChains[ms.currentDefunctIndex];
  if (!defunct) return;
  const n = state.players.length;
  let nextIdx = (ms.resolvingPlayerIndex + 1) % n;
  while (nextIdx !== ms.resolvingPlayerIndex) {
    const p = state.players[nextIdx]!;
    const shares = p.shares[defunct.chainId] ?? 0;
    if (shares > 0) {
      ms.resolvingPlayerIndex = nextIdx;
      return;
    }
    nextIdx = (nextIdx + 1) % n;
  }
  ms.currentDefunctIndex++;
  if (ms.currentDefunctIndex >= ms.defunctChains.length) {
    state.phase = "buy_stock";
    state.mergerState = undefined;
    state.pendingFoundTileId = undefined;
    events.push({ type: "merger_complete", payload: {} });
    return;
  }
  const nextDefunct = ms.defunctChains[ms.currentDefunctIndex]!;
  payBonuses(state, nextDefunct.chainId, nextDefunct.stockPrice, events);
  ms.resolvingPlayerIndex = ms.mergemakerIndex;
  const firstWithShares = state.players.findIndex((p) => (p.shares[nextDefunct.chainId] ?? 0) > 0);
  ms.resolvingPlayerIndex = firstWithShares >= 0 ? firstWithShares : ms.mergemakerIndex;
}

export function checkEndConditions(state: GameState): boolean {
  if (state.chains.length === 0) return false;
  const has41Plus = state.chains.some((c) => c.size >= 41);
  const allSafe = state.chains.every((c) => c.isSafe);
  return has41Plus || allSafe;
}

function computeFinalScores(state: GameState): PlayerFinalScore[] {
  return state.players.map((p) => {
    let liquidation = 0;
    let bonuses = 0;
    const breakdown: { chainId: ChainId; liquidation: number; bonus: number }[] = [];
    for (const chain of state.chains) {
      const shares = p.shares[chain.id] ?? 0;
      const liq = shares * chain.stockPrice;
      liquidation += liq;
      const holdings = state.players.map((pl) => ({ playerIndex: pl.seatIndex, count: pl.shares[chain.id] ?? 0 }));
      const withShares = holdings.filter((h) => h.count > 0).sort((a, b) => b.count - a.count);
      let bonusForPlayer = 0;
      if (withShares.length === 1 && withShares[0].playerIndex === p.seatIndex) {
        bonusForPlayer = getMajorityBonus(chain.stockPrice) + getMinorityBonus(chain.stockPrice);
      } else if (withShares.length >= 2) {
        const majorityBonus = getMajorityBonus(chain.stockPrice);
        const minorityBonus = getMinorityBonus(chain.stockPrice);
        const maxCount = withShares[0].count;
        const secondCount = withShares.find((h) => h.count < maxCount)?.count ?? 0;
        const majorityHolders = withShares.filter((h) => h.count === maxCount);
        const minorityHolders = withShares.filter((h) => h.count === secondCount && secondCount < maxCount);
        if (majorityHolders.some((h) => h.playerIndex === p.seatIndex)) {
          bonusForPlayer += majorityHolders.length === 1
            ? majorityBonus
            : Math.ceil((majorityBonus + minorityBonus) / majorityHolders.length / 100) * 100;
        }
        if (minorityHolders.some((h) => h.playerIndex === p.seatIndex)) {
          bonusForPlayer += Math.ceil(minorityBonus / minorityHolders.length / 100) * 100;
        }
      }
      bonuses += bonusForPlayer;
      breakdown.push({ chainId: chain.id, liquidation: liq, bonus: bonusForPlayer });
    }
    return {
      userId: p.userId,
      seatIndex: p.seatIndex,
      cash: p.cash,
      liquidation,
      bonuses,
      total: p.cash + liquidation + bonuses,
      breakdown,
    };
  });
}

function payBonuses(
  state: GameState,
  defunctChainId: ChainId,
  stockPrice: number,
  events: GameEvent[]
): void {
  const holdings = state.players.map((p) => ({
    playerIndex: p.seatIndex,
    count: p.shares[defunctChainId] ?? 0,
  }));
  const withShares = holdings.filter((h) => h.count > 0).sort((a, b) => b.count - a.count);
  if (withShares.length === 0) return;
  const majorityBonus = getMajorityBonus(stockPrice);
  const minorityBonus = getMinorityBonus(stockPrice);
  if (withShares.length === 1) {
    state.players[withShares[0].playerIndex].cash += majorityBonus + minorityBonus;
    events.push({
      type: "merger_bonus",
      payload: { defunctChainId, playerId: state.players[withShares[0].playerIndex].userId, majority: majorityBonus, minority: minorityBonus },
    });
    return;
  }
  const maxCount = withShares[0].count;
  const secondCount = withShares[1].count;
  const majorityHolders = withShares.filter((h) => h.count === maxCount);
  const minorityHolders = withShares.filter((h) => h.count === secondCount && h.count < maxCount);
  if (majorityHolders.length === 1) {
    state.players[majorityHolders[0].playerIndex].cash += majorityBonus;
    events.push({
      type: "merger_bonus",
      payload: { defunctChainId, playerId: state.players[majorityHolders[0].playerIndex].userId, majority: majorityBonus },
    });
  } else {
    const split = Math.ceil((majorityBonus + minorityBonus) / majorityHolders.length / 100) * 100;
    for (const h of majorityHolders) {
      state.players[h.playerIndex].cash += split;
    }
    events.push({
      type: "merger_bonus",
      payload: { defunctChainId, split, count: majorityHolders.length },
    });
  }
  if (minorityHolders.length >= 1) {
    const split = Math.ceil(minorityBonus / minorityHolders.length / 100) * 100;
    for (const h of minorityHolders) {
      state.players[h.playerIndex].cash += split;
    }
    events.push({
      type: "merger_bonus",
      payload: { defunctChainId, minority: split, count: minorityHolders.length },
    });
  }
}

export function applyAction(
  state: GameState,
  action: GameAction,
  playerId: string
): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  let nextState = JSON.parse(JSON.stringify(state)) as GameState;

  const currentPlayer = nextState.players[nextState.currentPlayerIndex];
  const mergerActions = ["merger_trade", "merger_sell", "merger_keep", "merger_survivor", "declare_end_game"];
  const isMergerAction = mergerActions.includes(action.type);
  if (!isMergerAction && (!currentPlayer || currentPlayer.userId !== playerId)) {
    return { state, events: [{ type: "error", payload: "Not your turn" }] };
  }

  switch (action.type) {
    case "place_tile": {
      const { tileId } = action;
      const adjacentChains = getAdjacentChains(nextState, tileId);
      const inFoundChainPhase = nextState.phase === "found_chain";
      const adjacentToFounded = isAdjacentToFounded(nextState, tileId);

      const handIdx = currentPlayer.hand.indexOf(tileId);
      currentPlayer.hand.splice(handIdx, 1);

      if (inFoundChainPhase && adjacentToFounded && adjacentChains.length === 0) {
        nextState.board[tileId] = "founded";
        events.push({ type: "tile_placed", payload: { tileId, outcome: "add_to_founding" } });
      } else if (adjacentChains.length === 0) {
        nextState.board[tileId] = "founded";
        nextState.phase = "found_chain";
        nextState.pendingFoundTileId = tileId;
        events.push({ type: "tile_placed", payload: { tileId, outcome: "found" } });
      } else if (adjacentChains.length === 1) {
        const chainId = adjacentChains[0];
        nextState.board[tileId] = chainId;
        nextState.pendingFoundTileId = undefined;
        const chain = nextState.chains.find((c) => c.id === chainId)!;
        if (!chain.foundingTileId) {
          const tilesInChain = Object.entries(nextState.board)
            .filter(([, cid]) => cid === chainId)
            .map(([cell]) => cell)
            .sort();
          if (tilesInChain.length > 0) chain.foundingTileId = tilesInChain[0];
        }
        chain.size += 1;
        chain.stockPrice = getStockPrice(chain.size);
        chain.isSafe = isSafeChain(chain.size);
        nextState.phase = "buy_stock";
        events.push({ type: "tile_placed", payload: { tileId, outcome: "grow", chainId } });
      } else {
        const mergedChainIds = adjacentChains;
        const chainSizes = mergedChainIds.map((id) => nextState.chains.find((c) => c.id === id)?.size ?? 0);
        const maxSize = Math.max(...chainSizes);
        const tiedForMax = mergedChainIds.filter((id) => (nextState.chains.find((c) => c.id === id)?.size ?? 0) === maxSize);
        const survivorChainId = tiedForMax.length === 1 ? tiedForMax[0] : null;
        const survivorChain = survivorChainId ? nextState.chains.find((c) => c.id === survivorChainId) : null;
        const defunctChains = survivorChainId ? buildDefunctChains(nextState, mergedChainIds, survivorChainId) : [];

        if (survivorChainId) {
          nextState.board[tileId] = survivorChainId;
          for (const [cell, chainId] of Object.entries(nextState.board)) {
            if (chainId !== "founded" && mergedChainIds.includes(chainId as ChainId) && chainId !== survivorChainId) {
              (nextState.board as Record<string, string>)[cell] = survivorChainId;
            }
          }
          const defunctTotalSize = defunctChains.reduce((s, d) => s + d.size, 0);
          survivorChain!.size += defunctTotalSize + 1;
          survivorChain!.stockPrice = getStockPrice(survivorChain!.size);
          survivorChain!.isSafe = isSafeChain(survivorChain!.size);
          for (const id of mergedChainIds) {
            if (id !== survivorChainId) {
              nextState.chains = nextState.chains.filter((c) => c.id !== id);
            }
          }
        } else {
          nextState.board[tileId] = "founded";
        }
        nextState.pendingFoundTileId = tileId;
        nextState.phase = "merger";
        const firstDefunct = defunctChains[0];
        let resolvingIdx = nextState.currentPlayerIndex;
        if (firstDefunct) {
          for (let i = 0; i < nextState.players.length; i++) {
            const idx = (nextState.currentPlayerIndex + i) % nextState.players.length;
            if ((nextState.players[idx]!.shares[firstDefunct.chainId] ?? 0) > 0) {
              resolvingIdx = idx;
              break;
            }
          }
        }
        nextState.mergerState = {
          mergemakerIndex: nextState.currentPlayerIndex,
          mergedChainIds,
          survivorChainId,
          defunctChains,
          currentDefunctIndex: 0,
          resolvingPlayerIndex: resolvingIdx,
          survivingSharesAvailable: survivorChain?.availableShares ?? 0,
        };
        if (defunctChains.length > 0) {
          payBonuses(nextState, defunctChains[0].chainId, defunctChains[0].stockPrice, events);
        }
        events.push({ type: "tile_placed", payload: { tileId, outcome: "merger", mergedChainIds } });
      }
      break;
    }

    case "cancel_found": {
      const tileId = nextState.pendingFoundTileId;
      if (!tileId) {
        return { state, events: [{ type: "error", payload: "No pending placement" }] };
      }
      const allFounded = getConnectedFoundedTiles(nextState, tileId);
      for (const t of allFounded) {
        delete nextState.board[t];
        currentPlayer.hand.push(t);
      }
      nextState.pendingFoundTileId = undefined;
      nextState.phase = "place_tile";
      events.push({ type: "placement_cancelled", payload: { tileIds: allFounded } });
      break;
    }

    case "found_chain": {
      const tileId = nextState.pendingFoundTileId;
      if (!tileId) {
        return { state, events: [{ type: "error", payload: "No pending found" }] };
      }

      const allFounded = getConnectedFoundedTiles(nextState, tileId);
      const chainSize = allFounded.length;

      const info = CHAIN_INFO[action.chainId];
      const newChain: Chain = {
        id: action.chainId,
        name: info.name,
        color: info.color,
        size: chainSize,
        stockPrice: getStockPrice(chainSize),
        availableShares: 25,
        isSafe: isSafeChain(chainSize),
        foundingTileId: tileId,
      };

      for (const t of allFounded) {
        nextState.board[t] = action.chainId;
      }
      nextState.chains.push(newChain);
      nextState.phase = "buy_stock";
      nextState.pendingFoundTileId = undefined;
      events.push({ type: "chain_founded", payload: { tileIds: allFounded, chainId: action.chainId } });
      break;
    }

    case "buy_stock": {
      const chain = nextState.chains.find((c) => c.id === action.chainId)!;
      const cost = chain.stockPrice * action.count;
      const newTotal = (nextState.stocksBoughtThisTurn ?? 0) + action.count;

      chain.availableShares -= action.count;
      currentPlayer.cash -= cost;
      currentPlayer.shares[action.chainId] =
        (currentPlayer.shares[action.chainId] ?? 0) + action.count;
      nextState.stocksBoughtThisTurn = newTotal;

      events.push({
        type: "stock_bought",
        payload: { chainId: action.chainId, count: action.count, playerId },
      });

      nextState.phase = newTotal >= 3 ? "draw_tile" : "buy_stock";
      break;
    }

    case "skip_buy": {
      if (nextState.phase !== "buy_stock") {
        return { state, events: [{ type: "error", payload: "Cannot skip" }] };
      }
      nextState.phase = "draw_tile";
      break;
    }

    case "discard_tile": {
      if (nextState.phase !== "place_tile") {
        return { state, events: [{ type: "error", payload: "Cannot discard in current phase" }] };
      }
      const { tileId } = action;
      const discardIdx = currentPlayer.hand.indexOf(tileId);
      if (discardIdx === -1) {
        return { state, events: [{ type: "error", payload: "Tile not in hand" }] };
      }
      currentPlayer.hand.splice(discardIdx, 1);
      const { drawn, remaining } = drawTiles(nextState.tileBag, 1);
      nextState.tileBag = remaining;
      if (drawn.length > 0) currentPlayer.hand.push(drawn[0]!);
      events.push({ type: "tile_discarded", payload: { tileId, drawn: drawn[0] } });
      break;
    }

    case "declare_end_game": {
      if (nextState.phase !== "buy_stock" && nextState.phase !== "place_tile") {
        return { state, events: [{ type: "error", payload: "Cannot declare now" }] };
      }
      if (!checkEndConditions(nextState)) {
        return { state, events: [{ type: "error", payload: "End conditions not met" }] };
      }
      nextState.pendingEndGame = true;
      events.push({ type: "end_game_declared", payload: { playerId } });
      break;
    }

    case "merger_survivor": {
      if (currentPlayer?.userId !== playerId) {
        return { state, events: [{ type: "error", payload: "Only mergemaker chooses survivor" }] };
      }
      const ms = nextState.mergerState!;
      if (ms.survivorChainId !== null) {
        return { state, events: [{ type: "error", payload: "Survivor already chosen" }] };
      }
      const survivorChainId = action.survivorChainId;
      const survivorChain = nextState.chains.find((c) => c.id === survivorChainId)!;
      const defunctChains = buildDefunctChains(nextState, ms.mergedChainIds, survivorChainId);
      const tileId = nextState.pendingFoundTileId!;
      nextState.board[tileId] = survivorChainId;
      for (const [cell, chainId] of Object.entries(nextState.board)) {
        if (chainId !== "founded" && ms.mergedChainIds.includes(chainId as ChainId) && chainId !== survivorChainId) {
          (nextState.board as Record<string, string>)[cell] = survivorChainId;
        }
      }
      const defunctTotalSize = defunctChains.reduce((s, d) => s + d.size, 0);
      survivorChain.size += defunctTotalSize + 1;
      survivorChain.stockPrice = getStockPrice(survivorChain.size);
      survivorChain.isSafe = isSafeChain(survivorChain.size);
      for (const id of ms.mergedChainIds) {
        if (id !== survivorChainId) {
          nextState.chains = nextState.chains.filter((c) => c.id !== id);
        }
      }
      ms.survivorChainId = survivorChainId;
      ms.defunctChains = defunctChains;
      ms.survivingSharesAvailable = survivorChain.availableShares;
      if (defunctChains.length > 0) {
        payBonuses(nextState, defunctChains[0].chainId, defunctChains[0].stockPrice, events);
      }
      events.push({ type: "merger_survivor", payload: { survivorChainId } });
      break;
    }

    case "merger_trade": {
      const ms = nextState.mergerState!;
      const resolvingPlayer = nextState.players[ms.resolvingPlayerIndex];
      if (!resolvingPlayer || resolvingPlayer.userId !== playerId) {
        return { state, events: [{ type: "error", payload: "Not your turn to resolve shares" }] };
      }
      const defunct = ms.defunctChains[ms.currentDefunctIndex];
      if (!defunct || defunct.chainId !== action.defunctChainId) {
        return { state, events: [{ type: "error", payload: "Invalid defunct chain" }] };
      }
      const count = action.count;
      const sharesReceived = count / 2;
      resolvingPlayer.shares[action.defunctChainId] = (resolvingPlayer.shares[action.defunctChainId] ?? 0) - count;
      resolvingPlayer.shares[ms.survivorChainId!] = (resolvingPlayer.shares[ms.survivorChainId!] ?? 0) + sharesReceived;
      ms.survivingSharesAvailable -= sharesReceived;
      const survivorChain = nextState.chains.find((c) => c.id === ms.survivorChainId)!;
      survivorChain.availableShares -= sharesReceived;
      events.push({ type: "merger_trade", payload: { defunctChainId: action.defunctChainId, count, playerId } });
      if ((resolvingPlayer.shares[action.defunctChainId] ?? 0) <= 0) {
        advanceMergerResolution(nextState, events);
      }
      break;
    }

    case "merger_sell": {
      const ms = nextState.mergerState!;
      const resolvingPlayer = nextState.players[ms.resolvingPlayerIndex];
      if (!resolvingPlayer || resolvingPlayer.userId !== playerId) {
        return { state, events: [{ type: "error", payload: "Not your turn to resolve shares" }] };
      }
      const defunct = ms.defunctChains[ms.currentDefunctIndex];
      if (!defunct || defunct.chainId !== action.defunctChainId) {
        return { state, events: [{ type: "error", payload: "Invalid defunct chain" }] };
      }
      const count = action.count;
      const cash = defunct.stockPrice * count;
      resolvingPlayer.shares[action.defunctChainId] = (resolvingPlayer.shares[action.defunctChainId] ?? 0) - count;
      resolvingPlayer.cash += cash;
      events.push({ type: "merger_sell", payload: { defunctChainId: action.defunctChainId, count, playerId, cash } });
      if ((resolvingPlayer.shares[action.defunctChainId] ?? 0) <= 0) {
        advanceMergerResolution(nextState, events);
      }
      break;
    }

    case "merger_keep": {
      const ms = nextState.mergerState!;
      const resolvingPlayer = nextState.players[ms.resolvingPlayerIndex];
      if (!resolvingPlayer || resolvingPlayer.userId !== playerId) {
        return { state, events: [{ type: "error", payload: "Not your turn to resolve shares" }] };
      }
      const defunct = ms.defunctChains[ms.currentDefunctIndex];
      if (!defunct || defunct.chainId !== action.defunctChainId) {
        return { state, events: [{ type: "error", payload: "Invalid defunct chain" }] };
      }
      events.push({ type: "merger_keep", payload: { defunctChainId: action.defunctChainId, playerId } });
      advanceMergerResolution(nextState, events);
      break;
    }

    default: {
      const _: never = action;
      return { state, events: [{ type: "error", payload: "Unknown action" }] };
    }
  }

  if (nextState.phase === "draw_tile") {
    const { drawn, remaining } = drawTiles(nextState.tileBag, 1);
    nextState.tileBag = remaining;
    if (drawn.length > 0) currentPlayer.hand.push(...drawn);
    nextState.stocksBoughtThisTurn = 0;
    nextState.currentPlayerIndex = (nextState.currentPlayerIndex + 1) % nextState.players.length;
    if (nextState.pendingEndGame) {
      nextState.phase = "finished";
      nextState.pendingEndGame = undefined;
      nextState.finalScores = computeFinalScores(nextState);
      events.push({ type: "game_finished", payload: { scores: nextState.finalScores } });
    } else {
      nextState.phase = "place_tile";
      events.push({ type: "turn_advanced", payload: { nextPlayerIndex: nextState.currentPlayerIndex } });
    }
  }

  return { state: nextState, events };
}
