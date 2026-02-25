# Next Steps for Acquire Game Development

**Instructions for Cursor (or any AI assistant):** When continuing development on this project, read this file first. Implement the remaining phases in order (Phase 2 → 3 → 4 → 5). Do not skip ahead. The project has Phase 1 complete (scaffold, auth, Prisma, rooms, Socket.IO). Continue with Phases 2–5 as described below.

---

## Current State (Phase 1 Complete)

- Next.js 14+ App Router, TypeScript, Tailwind, Prisma, NextAuth, Socket.IO
- Auth: Google + Email magic link
- Rooms: create, join via invite URL, lobby with ready toggle, host starts game
- Realtime: Socket.IO with `room:state` for lobby updates
- Game page is a stub; engine has types only

---

## Phase 2: Engine Skeleton + Tile Placement Loop + Realtime Sync

**Goal:** Players can place tiles on the board; server validates and syncs state.

### Tasks

1. **Engine (`/src/lib/engine/`)**
   - `actions.ts`: Zod schemas for `PlaceTile`, `FoundChain`, `BuyStock`, etc.
   - `rules/board.ts`: Valid tile IDs (1A–12I), adjacency logic
   - `rules/tiles.ts`: Tile bag generation, draw logic
   - `validate.ts`: `validateAction(state, action, playerId) -> {ok: true} | {ok: false, error}`
   - `reducer.ts`: `applyAction(state, action, playerId) -> {state, events}`

2. **Initial game state**
   - Create proper initial state when host starts: shuffle tile bag, deal 6 tiles per player, empty board, no chains
   - Map `RoomPlayer` (userId) to engine `PlayerState` (seatIndex)

3. **Tile placement flow**
   - Phase `place_tile`: current player selects tile from hand, clicks cell → `PlaceTile` action
   - Validate: tile in hand, cell empty, cell matches tile ID
   - Resolve: no chain / found chain / grow chain / merger (stub merger for now)
   - If found chain: phase → `found_chain`, player picks chain
   - If grow: add to chain, phase → `buy_stock`
   - If no chain: phase → `buy_stock`

4. **Socket.IO integration**
   - On `action:request`: validate → apply → persist to `Game.stateJson` → emit `game:state` and `game:events`
   - On `game:request_state`: load from DB, emit `game:state`

5. **Game UI**
   - Render 12×9 board grid; highlight valid placement cells
   - Show hand tiles; select one, click cell to place
   - Right panel: Chains tab (empty for now), Log tab (event feed)

---

## Phase 3: Chain Founding/Growth + Pricing + Stock Buy Phase

**Goal:** Full tile placement with chain founding, growth, and stock purchases.

### Tasks

1. **Pricing (`/src/lib/engine/rules/pricing.ts`)**
   - Classic Acquire price table: chain size 2–41 → price
   - Safe chain threshold: 11+ tiles

2. **Chain founding**
   - When tile placed with no adjacent chains: player chooses from available chains (not yet on board)
   - Create chain with size 1, set stock price

3. **Stock buy phase**
   - After placement resolution: current player may buy 0–3 shares
   - One chain per buy; total 3 max
   - Validate: enough cash, shares available
   - Deduct cash, add shares to player

4. **Draw + advance turn**
   - Draw 1 tile from bag to hand
   - Advance `currentPlayerIndex`; if `place_tile`, next player

5. **UI**
   - Chains tab: list chains with size, price, available shares
   - Portfolio tab: cash, shares per chain
   - Actions: buy share buttons (chain, count)

---

## Phase 4: Merger Resolution + Bonuses + Trade/Sell/Keep

**Goal:** Correct merger flow with bonuses and share resolution.

### Tasks

1. **Merger detection**
   - Tile placement adjacent to 2+ chains → merger
   - Safe chains (11+ tiles) cannot be merged into

2. **Survivor selection**
   - Largest chain survives; tie-break: current player chooses

3. **Bonuses**
   - Majority: largest shareholder in defunct chain
   - Minority: second-largest (if exists)
   - Pay per defunct chain per classic rules

4. **Share resolution (per defunct chain, per player)**
   - In turn order, each player with defunct shares chooses:
     - **Trade**: 2:1 into surviving chain (if shares available)
     - **Sell**: at current defunct chain price
     - **Keep**: retain certificates; value at game end
   - Track remaining surviving shares for trade availability

5. **Multi-chain mergers**
   - One placement can trigger multiple defunct chains (e.g. tile connects 3 chains)

6. **UI**
   - Merger modal/panel: show survivor, defunct chains, bonuses
   - For each defunct chain: trade/sell/keep buttons with counts

---

## Phase 5: End Game + Scoring + Polish + Tests

**Goal:** Complete game with final scoring and Vitest coverage.

### Tasks

1. **End conditions**
   - One chain reaches 41+ tiles, OR all chains are safe
   - Phase → `finished`

2. **Final scoring**
   - Final majority/minority bonuses
   - Liquidate all shares at final prices
   - Total = cash + liquidation + bonuses

3. **Scoreboard**
   - Show final scores with breakdown (cash, liquidation, bonuses per chain)

4. **Vitest tests** (in `/src/lib/engine/` or `/tests/`)
   - Founding a chain
   - Growing a chain
   - Illegal placement detection
   - Safe chain cannot be merged into
   - Merger survivor selection (size + tie-breaker)
   - Majority/minority bonus payout correctness
   - Trade/sell/keep correctness with share availability
   - End game scoring correctness

5. **Polish**
   - Clear validation errors to client; display in UI
   - Disconnect/reconnect: restore state on `game:request_state`

---

## Reference Files

- `docs/rules.md` – Classic Acquire rules mapping
- `docs/engine.md` – State machine, phases, actions
- `prisma/schema.prisma` – Data model
- `src/lib/engine/types.ts` – Engine type definitions

---

## Do Not Implement (MVP Scope)

- AI bots
- Matchmaking / public lobby
- Chat
- Cosmetics / themes
- Turn timer
