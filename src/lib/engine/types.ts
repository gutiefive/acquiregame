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
  foundingTileId?: TileId;
};

export type PlayerState = {
  userId: string;
  seatIndex: number;
  cash: number;
  shares: Record<string, number>;
  hand: TileId[];
};

export const CHAIN_IDS: ChainId[] = [
  "worldwide",
  "american",
  "festival",
  "imperial",
  "continental",
  "tower",
  "luxor",
];

export const CHAIN_INFO: Record<
  ChainId,
  { name: string; color: string }
> = {
  worldwide: { name: "Worldwide", color: "#D4AF37" },
  american: { name: "American", color: "#E07850" },
  festival: { name: "Festival", color: "#228B22" },
  imperial: { name: "Imperial", color: "#8B4513" },
  continental: { name: "Continental", color: "#4169E1" },
  tower: { name: "Tower", color: "#DC143C" },
  luxor: { name: "Luxor", color: "#FFD700" },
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

export type PlayerFinalScore = {
  userId: string;
  seatIndex: number;
  cash: number;
  liquidation: number;
  bonuses: number;
  total: number;
  breakdown: { chainId: ChainId; liquidation: number; bonus: number }[];
};

export type GameState = {
  phase: GamePhase;
  players: PlayerState[];
  board: Record<TileId, ChainId | "founded">;
  chains: Chain[];
  tileBag: TileId[];
  currentPlayerIndex: number;
  stocksBoughtThisTurn: number;
  pendingFoundTileId?: TileId;
  mergerState?: MergerState;
  pendingEndGame?: boolean;
  finalScores?: PlayerFinalScore[];
};

export type DefunctChainInfo = {
  chainId: ChainId;
  size: number;
  stockPrice: number;
};

export type MergerState = {
  mergemakerIndex: number;
  mergedChainIds: ChainId[];
  survivorChainId: ChainId | null;
  defunctChains: DefunctChainInfo[];
  currentDefunctIndex: number;
  resolvingPlayerIndex: number;
  survivingSharesAvailable: number;
};
