/**
 * Tile bag: 108 tiles (one per cell), shuffle and draw logic
 */

import { ALL_TILE_IDS } from "./board";

export function createShuffledTileBag(rng: () => number = Math.random): string[] {
  const bag = [...ALL_TILE_IDS];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

export function drawTiles(bag: string[], count: number): { drawn: string[]; remaining: string[] } {
  const drawn = bag.slice(0, count);
  const remaining = bag.slice(count);
  return { drawn, remaining };
}
