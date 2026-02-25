# Game Engine State Machine

## Overview

The game engine is a pure, deterministic module in `/lib/engine`. The server is the only place that mutates state; clients send intents (actions) only.

## Phases

1. **lobby** - Waiting for players, host starts
2. **place_tile** - Current player places one tile from hand
3. **resolve_placement** - Server resolves: found/grow/merger
4. **found_chain** - (If founding) Player chooses which chain to found
5. **merger** - (If merger) Resolve survivor, bonuses, trade/sell/keep
6. **buy_stock** - Current player may buy up to 3 shares
7. **draw_tile** - Draw replacement, advance turn
8. **finished** - Game over, show scores

## Actions (Zod-validated)

- `place_tile` - { tile: string } (e.g. "1A")
- `found_chain` - { chainId: string }
- `buy_stock` - { chainId: string, count: number }
- `merger_trade` - { defunctChainId: string, count: number }
- `merger_sell` - { defunctChainId: string, count: number }
- `merger_keep` - { defunctChainId: string }

## State Shape

```ts
{
  phase: string;
  players: PlayerState[];
  board: Record<string, string>;  // cellId -> chainId or "founded"
  chains: Chain[];
  tileBag: string[];
  currentPlayerIndex: number;
  mergerState?: MergerState;  // When in merger resolution
}
```

## Validation Flow

1. Client sends `action:request` with payload
2. Server runs `validateAction(state, action, playerId)`
3. If invalid → `action:rejected` with error
4. If valid → `applyAction` → persist → emit `game:state` and `game:events`

## Reconnect

On reconnect, client emits `game:request_state`. Server responds with full `game:state` snapshot.
