import type { GameState, PlayerState } from "./types";
import { createShuffledTileBag, drawTiles } from "./rules/tiles";

export function createInitialState(
  playerUserIds: string[],
  rng: () => number = Math.random
): GameState {
  const bag = createShuffledTileBag(rng);
  const players: PlayerState[] = [];
  let bagIndex = 0;

  for (let i = 0; i < playerUserIds.length; i++) {
    const { drawn, remaining } = drawTiles(bag.slice(bagIndex), 6);
    bagIndex += 6;

    const shares: Record<string, number> = {};
    players.push({
      userId: playerUserIds[i],
      seatIndex: i,
      cash: 6000,
      shares,
      hand: drawn,
    });
  }

  const remainingBag = bag.slice(bagIndex);

  return {
    phase: "place_tile",
    players,
    board: {},
    chains: [],
    tileBag: remainingBag,
    currentPlayerIndex: 0,
    stocksBoughtThisTurn: 0,
  };
}
