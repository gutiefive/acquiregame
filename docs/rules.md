# Acquire Rules & Assumptions

This document describes how our implementation maps to classic Acquire rules.

## Board & Tiles

- **Board**: 12×9 grid (columns 1–12, rows A–I)
- **Tiles**: 108 tiles, one per cell (e.g. 1A, 2B, 12I)
- **Tile bag**: Shuffled at game start; each player draws 6 tiles initially

## Hotel Chains

Classic hotel theme with standard names and colors:

| Chain | Color |
|-------|-------|
| Worldwide | Gold |
| American | Coral |
| Festival | Green |
| Imperial | Brown |
| Continental | Blue |
| Tower | Red |
| Luxor | Yellow |

## Founding & Growing

- **Founding**: Placing a tile adjacent to no existing chain founds a new chain (player chooses which available chain)
- **Growing**: Placing adjacent to exactly one chain adds to that chain
- **Merger**: Placing adjacent to 2+ chains triggers a merger

## Mergers

- **Safe chains**: Chains with 11+ tiles cannot be merged into
- **Survivor**: Largest chain survives; ties broken by current player choice
- **Bonuses**: Majority (largest shareholder) and minority (second-largest) get bonuses per defunct chain
- **Share resolution**: Each player with defunct shares chooses: trade 2:1, sell at current price, or keep

## Stock & Pricing

- Stock prices follow the classic table by chain size (2–41)
- Players may buy up to 3 shares per turn after placing
- Only one chain per buy (can buy from multiple chains, 3 total)

## End Game

- Game ends when one chain reaches 41+ tiles OR all chains are safe
- Final majority/minority bonuses
- Liquidate all shares at final prices
- Highest total (cash + liquidation + bonuses) wins

## Implementation Notes

- **2–6 players** only
- **No turn timer** in MVP
- **Private rooms** only (invite link, no public lobby)
- **Server-authoritative**: All state changes validated and applied on server
