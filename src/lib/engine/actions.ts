import { z } from "zod";

const chainIdSchema = z.enum([
  "worldwide",
  "american",
  "festival",
  "imperial",
  "continental",
  "tower",
  "luxor",
]);

const tileIdSchema = z
  .string({ required_error: "tileId is required" })
  .trim()
  .regex(/^\d{1,2}[A-I]$/, "Tile ID must match format like 1A, 7G, 12I");

export const placeTileSchema = z.object({
  type: z.literal("place_tile"),
  tileId: tileIdSchema,
});

export const foundChainSchema = z.object({
  type: z.literal("found_chain"),
  chainId: chainIdSchema,
});

export const cancelFoundSchema = z.object({
  type: z.literal("cancel_found"),
});

export const buyStockSchema = z.object({
  type: z.literal("buy_stock"),
  chainId: chainIdSchema,
  count: z.number().int().min(1).max(3),
});

export const mergerTradeSchema = z.object({
  type: z.literal("merger_trade"),
  defunctChainId: chainIdSchema,
  count: z.number().int().min(1),
});

export const mergerSellSchema = z.object({
  type: z.literal("merger_sell"),
  defunctChainId: chainIdSchema,
  count: z.number().int().min(1),
});

export const mergerKeepSchema = z.object({
  type: z.literal("merger_keep"),
  defunctChainId: chainIdSchema,
});

export const mergerSurvivorSchema = z.object({
  type: z.literal("merger_survivor"),
  survivorChainId: chainIdSchema,
});

export const skipBuySchema = z.object({
  type: z.literal("skip_buy"),
});

export const discardTileSchema = z.object({
  type: z.literal("discard_tile"),
  tileId: z.string().min(1, "tileId is required"),
});

export const declareEndGameSchema = z.object({
  type: z.literal("declare_end_game"),
});

export const actionSchema = z.union([
  placeTileSchema,
  discardTileSchema,
  foundChainSchema,
  cancelFoundSchema,
  buyStockSchema,
  mergerTradeSchema,
  mergerSellSchema,
  mergerKeepSchema,
  mergerSurvivorSchema,
  skipBuySchema,
  declareEndGameSchema,
]);

export type PlaceTileAction = z.infer<typeof placeTileSchema>;
export type FoundChainAction = z.infer<typeof foundChainSchema>;
export type CancelFoundAction = z.infer<typeof cancelFoundSchema>;
export type BuyStockAction = z.infer<typeof buyStockSchema>;
export type MergerTradeAction = z.infer<typeof mergerTradeSchema>;
export type MergerSellAction = z.infer<typeof mergerSellSchema>;
export type MergerKeepAction = z.infer<typeof mergerKeepSchema>;
export type MergerSurvivorAction = z.infer<typeof mergerSurvivorSchema>;
export type SkipBuyAction = z.infer<typeof skipBuySchema>;
export type DiscardTileAction = z.infer<typeof discardTileSchema>;
export type DeclareEndGameAction = z.infer<typeof declareEndGameSchema>;
export type GameAction = z.infer<typeof actionSchema>;
