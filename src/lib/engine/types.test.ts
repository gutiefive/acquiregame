import { describe, it, expect } from "vitest";
import type { ChainId, TileId } from "./types";

describe("engine types", () => {
  it("ChainId is a string union", () => {
    const id: ChainId = "worldwide";
    expect(id).toBe("worldwide");
  });

  it("TileId format", () => {
    const tile: TileId = "1A";
    expect(tile).toMatch(/^\d{1,2}[A-I]$/);
  });
});
