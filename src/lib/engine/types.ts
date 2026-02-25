/**
 * Game engine types - Phase 2+
 * Pure deterministic state; server is sole authority.
 */

export type TileId = string; // e.g. "1A", "12I"

export type ChainId =
  | "worldwide"
  | "american"
  | "festival"
  | "imperial"
  | "continental"
  | "tower"
  | "luxor";

export type Chain = {
  id: ChainId;
  name: string;
  color: string;
  size: number;
  stockPrice: number;
  availableShares: number;
  isSafe: boolean;
};

export type PlayerState = {
  userId: string;
  seatIndex: number;
  cash: number;
  shares: Record<ChainId, number>;
  hand: TileId[];
};

export type GamePhase =
  | "lobby"
  | "place_tile"
  | "resolve_placement"
  | "found_chain"
  | "merger"
  | "buy_stock"
  | "draw_tile"
  | "finished";

export type GameState = {
  phase: GamePhase;
  players: PlayerState[];
  board: Record<TileId, ChainId | "founded">;
  chains: Chain[];
  tileBag: TileId[];
  currentPlayerIndex: number;
  mergerState?: unknown; // Phase 4
};
