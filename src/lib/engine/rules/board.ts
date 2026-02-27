/**
 * Acquire board: 12 columns (1-12), 9 rows (A-I)
 * Orthogonal adjacency only (no diagonals)
 */

const COLS = 12;
const ROWS = ["A", "B", "C", "D", "E", "F", "G", "H", "I"] as const;

export const ALL_TILE_IDS: string[] = [];
for (const row of ROWS) {
  for (let col = 1; col <= COLS; col++) {
    ALL_TILE_IDS.push(`${col}${row}`);
  }
}

export function isValidTileId(tileId: string): boolean {
  return ALL_TILE_IDS.includes(tileId);
}

export function getAdjacentTiles(tileId: string): string[] {
  const match = tileId.match(/^(\d+)([A-I])$/);
  if (!match) return [];

  const col = parseInt(match[1], 10);
  const rowIdx = ROWS.indexOf(match[2] as (typeof ROWS)[number]);
  if (rowIdx === -1) return [];

  const adjacent: string[] = [];

  if (col > 1) adjacent.push(`${col - 1}${ROWS[rowIdx]}`);
  if (col < COLS) adjacent.push(`${col + 1}${ROWS[rowIdx]}`);
  if (rowIdx > 0) adjacent.push(`${col}${ROWS[rowIdx - 1]}`);
  if (rowIdx < ROWS.length - 1) adjacent.push(`${col}${ROWS[rowIdx + 1]}`);

  return adjacent;
}
