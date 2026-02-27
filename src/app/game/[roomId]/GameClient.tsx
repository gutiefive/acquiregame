"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { createSocket } from "@/lib/socket-client";
import type { GameState, Chain, MergerState, PlayerFinalScore } from "@/lib/engine/types";
import { CHAIN_INFO } from "@/lib/engine/types";
import { getAdjacentTiles } from "@/lib/engine/rules/board";
import { hasValidPlacement } from "@/lib/engine/validate";
import { BoardCell } from "./components/BoardCell";
import { TilePiece } from "./components/TilePiece";

type Player = {
  id: string;
  name: string | null;
  image: string | null;
  seatIndex: number;
};

const ROWS = ["A", "B", "C", "D", "E", "F", "G", "H", "I"];
const COLS = 12;

function Scoreboard({
  scores,
  players,
}: {
  scores: PlayerFinalScore[];
  players: { id: string; name: string | null }[];
}) {
  const sorted = [...scores].sort((a, b) => b.total - a.total);
  const winner = sorted[0];
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-amber-700">Final Scores</p>
      {sorted.map((s, i) => {
        const p = players.find((pl) => pl.id === s.userId);
        return (
          <div
            key={s.userId}
            className={`rounded border p-2 ${i === 0 ? "border-amber-400 bg-amber-50" : "border-stone-200"}`}
          >
            <div className="flex items-center justify-between">
              <span className="font-medium">
                {i + 1}. {p?.name ?? s.userId}
                {i === 0 && " (Winner)"}
              </span>
              <span className="text-lg font-bold text-stone-800">${s.total.toLocaleString()}</span>
            </div>
            <div className="mt-1 flex gap-3 text-xs text-stone-500">
              <span>Cash: ${s.cash.toLocaleString()}</span>
              <span>Liquidation: ${s.liquidation.toLocaleString()}</span>
              <span>Bonuses: ${s.bonuses.toLocaleString()}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function MergerPanel({
  mergerState,
  gameState,
  currentUserId,
  players,
  onSurvivor,
  onTrade,
  onSell,
  onKeep,
}: {
  mergerState: MergerState;
  gameState: GameState;
  currentUserId: string;
  players: { id: string; name: string | null }[];
  onSurvivor: (chainId: string) => void;
  onTrade: (defunctChainId: string, count: number) => void;
  onSell: (defunctChainId: string, count: number) => void;
  onKeep: (defunctChainId: string) => void;
}) {
  const { survivorChainId, defunctChains, currentDefunctIndex, resolvingPlayerIndex, survivingSharesAvailable } = mergerState;
  const resolvingPlayer = gameState.players[resolvingPlayerIndex];
  const isResolving = resolvingPlayer?.userId === currentUserId;
  const currentDefunct = defunctChains[currentDefunctIndex];
  const survivorChain = survivorChainId ? gameState.chains.find((c) => c.id === survivorChainId) : null;

  if (survivorChainId === null) {
    const maxSize = Math.max(
      ...mergerState.mergedChainIds.map((id) => gameState.chains.find((c) => c.id === id)?.size ?? 0)
    );
    const tiedOptions = mergerState.mergedChainIds.filter(
      (id) => (gameState.chains.find((c) => c.id === id)?.size ?? 0) === maxSize
    );
    const mergemaker = gameState.players[mergerState.mergemakerIndex];
    const canChoose = mergemaker?.userId === currentUserId;
    return (
      <div className="space-y-2">
        <p className="text-sm font-medium text-amber-700">Merger — Choose survivor (tie)</p>
        <div className="flex flex-wrap gap-2">
          {tiedOptions.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onSurvivor(id)}
              disabled={!canChoose}
              className="rounded bg-amber-600 px-3 py-1 text-sm text-white hover:bg-amber-700 disabled:opacity-50"
            >
              {CHAIN_INFO[id as keyof typeof CHAIN_INFO]?.name ?? id}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (!currentDefunct) return <p className="text-sm text-stone-500">Resolving merger...</p>;

  const myShares = isResolving ? (resolvingPlayer?.shares[currentDefunct.chainId] ?? 0) : 0;

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-amber-700">Merger resolution</p>
      <p className="text-xs text-stone-500">
        Survivor: {survivorChain?.name} · Defunct: {CHAIN_INFO[currentDefunct.chainId as keyof typeof CHAIN_INFO]?.name ?? currentDefunct.chainId} (${currentDefunct.stockPrice}/share)
      </p>
      <p className="text-xs text-stone-500">
        {survivingSharesAvailable} surviving shares available for trade (2:1)
      </p>
      {!isResolving ? (
        <p className="text-sm text-stone-500">
          Waiting for {resolvingPlayer && players.find((p) => p.id === resolvingPlayer.userId)?.name} to resolve shares...
        </p>
      ) : myShares <= 0 ? (
        <div className="space-y-2">
          <p className="text-sm text-stone-500">No shares in {CHAIN_INFO[currentDefunct.chainId as keyof typeof CHAIN_INFO]?.name ?? currentDefunct.chainId}</p>
          <button
            type="button"
            onClick={() => onKeep(currentDefunct.chainId)}
            className="rounded bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-700"
          >
            Continue
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs">You have {myShares} shares. Choose:</p>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: Math.floor(myShares / 2) }, (_, i) => (i + 1) * 2)
              .filter((n) => n / 2 <= survivingSharesAvailable)
              .map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onTrade(currentDefunct.chainId, n)}
                  className="rounded bg-blue-100 px-2 py-0.5 text-xs hover:bg-blue-200"
                >
                  Trade {n}→{n / 2}
                </button>
              ))}
            {Array.from({ length: myShares }, (_, i) => i + 1).map((n) => (
              <button
                key={`sell-${n}`}
                type="button"
                onClick={() => onSell(currentDefunct.chainId, n)}
                className="rounded bg-green-100 px-2 py-0.5 text-xs hover:bg-green-200"
              >
                Sell {n} (${currentDefunct.stockPrice * n})
              </button>
            ))}
            <button
              type="button"
              onClick={() => onKeep(currentDefunct.chainId)}
              className="rounded bg-stone-200 px-2 py-0.5 text-xs hover:bg-stone-300"
            >
              Keep all
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const PREVIEW_STATE: GameState = {
  phase: "place_tile",
  players: [
    { userId: "preview", seatIndex: 0, cash: 6000, shares: { worldwide: 2, american: 1 }, hand: ["1A", "2B", "3C", "4D", "5E", "6F"] },
  ],
  board: {
    "1A": "worldwide",
    "2A": "worldwide",
    "1B": "worldwide",
    "3A": "american",
    "4A": "american",
  },
  chains: [
    { id: "worldwide", name: "Worldwide", color: "#D4AF37", size: 3, stockPrice: 300, availableShares: 22, isSafe: false, foundingTileId: "1A" },
    { id: "american", name: "American", color: "#E07850", size: 2, stockPrice: 200, availableShares: 23, isSafe: false, foundingTileId: "3A" },
  ],
  tileBag: [],
  currentPlayerIndex: 0,
  stocksBoughtThisTurn: 0,
};

export function GameClient({
  roomId,
  currentUserId,
  players,
}: {
  roomId: string;
  currentUserId: string;
  players: Player[];
}) {
  const [socket, setSocket] = useState<ReturnType<typeof createSocket> | null>(null);
  const [connected, setConnected] = useState(false);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [events, setEvents] = useState<unknown[]>([]);
  const [selectedTile, setSelectedTile] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"chains" | "portfolio" | "actions" | "log" | "scores">("actions");

  const sendAction = useCallback(
    (action: unknown) => {
      if (!socket?.connected) return;
      setError(null);
      socket.emit("action:request", action);
    },
    [socket]
  );

  useEffect(() => {
    const s = createSocket(roomId, currentUserId);
    setSocket(s);

    s.on("connect", () => setConnected(true));
    s.on("disconnect", () => setConnected(false));

    s.on("game:state", (state: GameState) => {
      setGameState(state);
      if (state.phase === "finished") setActiveTab("scores");
      else if (
        state.phase === "buy_stock" &&
        state.players[state.currentPlayerIndex]?.userId === currentUserId
      ) {
        setActiveTab("actions");
      } else if (
        state.phase === "merger" &&
        state.mergerState &&
        (state.players[state.mergerState.mergemakerIndex]?.userId === currentUserId ||
          state.players[state.mergerState.resolvingPlayerIndex]?.userId === currentUserId)
      ) {
        setActiveTab("actions");
      }
      const actingPlayer =
        state.phase === "merger" && state.mergerState
          ? state.players[state.mergerState.resolvingPlayerIndex]
          : state.players[state.currentPlayerIndex];
      if (actingPlayer?.userId.startsWith("ai-bot-")) {
        s.emit("ai:request_turn");
      }
    });

    s.on("game:events", (evs: unknown) => {
      const list = Array.isArray(evs) ? evs : [evs];
      setEvents((prev) => [...prev, ...list]);
    });

    s.on("action:rejected", (data: { error?: string }) => {
      setError(data.error ?? "Action rejected");
    });

    return () => {
      s.disconnect();
    };
  }, [roomId, currentUserId]);

  useEffect(() => {
    if (socket?.connected) {
      socket.emit("game:request_state");
    }
  }, [socket, connected]);

  useEffect(() => {
    if (!socket?.connected || !gameState) return;
    const actingPlayer =
      gameState.phase === "merger" && gameState.mergerState
        ? gameState.players[gameState.mergerState.resolvingPlayerIndex]
        : gameState.players[gameState.currentPlayerIndex];
    if (!actingPlayer?.userId.startsWith("ai-bot-")) return;
    const id = setInterval(() => socket.emit("ai:request_turn"), 1000);
    return () => clearInterval(id);
  }, [socket, gameState]);

  const displayState = gameState ?? PREVIEW_STATE;
  const isPreview = !gameState;
  const actingPlayer =
    !isPreview && displayState.phase === "merger" && displayState.mergerState
      ? displayState.players[
          displayState.mergerState.survivorChainId === null
            ? displayState.mergerState.mergemakerIndex
            : displayState.mergerState.resolvingPlayerIndex
        ]
      : displayState.players[displayState.currentPlayerIndex];
  const currentPlayer = actingPlayer;
  const isMyTurn = !isPreview && currentPlayer?.userId === currentUserId;
  const myPlayer = isPreview
    ? displayState.players[0]
    : displayState.players.find((p) => p.userId === currentUserId);

  const handleCellClick = (tileId: string) => {
    if (isPreview || !gameState || !selectedTile || !isMyTurn) return;
    const canPlaceDuringFound =
      gameState.phase === "found_chain" &&
      !gameState.board[tileId] &&
      selectedTile === tileId &&
      getAdjacentTiles(tileId).some((adj) => gameState!.board[adj] === "founded");
    if (gameState.phase !== "place_tile" && !canPlaceDuringFound) return;
    if (gameState.board[tileId]) return;
    if (selectedTile !== tileId) return;
    sendAction({ type: "place_tile", tileId });
    setSelectedTile(null);
  };

  const handleFoundChain = (chainId: string) => {
    if (isPreview || !gameState || !isMyTurn || gameState.phase !== "found_chain") return;
    sendAction({ type: "found_chain", chainId });
  };

  const handleCancelFound = () => {
    if (isPreview || !gameState || !isMyTurn || gameState.phase !== "found_chain") return;
    sendAction({ type: "cancel_found" });
  };

  const handleBuyStock = (chainId: string, count: number) => {
    if (isPreview || !gameState || !isMyTurn || gameState.phase !== "buy_stock") return;
    sendAction({ type: "buy_stock", chainId, count });
  };

  const handleSkipBuy = () => {
    if (isPreview || !gameState || !isMyTurn || gameState.phase !== "buy_stock") return;
    sendAction({ type: "skip_buy" });
  };

  const handleDiscardTile = (tileId: string) => {
    if (isPreview || !gameState || !isMyTurn || gameState.phase !== "place_tile") return;
    sendAction({ type: "discard_tile", tileId });
    setSelectedTile(null);
  };

  const handleMergerSurvivor = (survivorChainId: string) => {
    if (isPreview || !gameState || gameState.phase !== "merger") return;
    const mergemaker = gameState.mergerState && gameState.players[gameState.mergerState.mergemakerIndex];
    if (mergemaker?.userId !== currentUserId) return;
    sendAction({ type: "merger_survivor", survivorChainId });
  };

  const handleMergerTrade = (defunctChainId: string, count: number) => {
    if (isPreview || !gameState || gameState.phase !== "merger") return;
    sendAction({ type: "merger_trade", defunctChainId, count });
  };

  const handleMergerSell = (defunctChainId: string, count: number) => {
    if (isPreview || !gameState || gameState.phase !== "merger") return;
    sendAction({ type: "merger_sell", defunctChainId, count });
  };

  const handleMergerKeep = (defunctChainId: string) => {
    if (isPreview || !gameState || gameState.phase !== "merger") return;
    sendAction({ type: "merger_keep", defunctChainId });
  };

  const handleDeclareEndGame = () => {
    if (isPreview || !gameState) return;
    if (gameState.phase !== "buy_stock" && gameState.phase !== "place_tile") return;
    if (!isMyTurn) return;
    sendAction({ type: "declare_end_game" });
  };

  const canDeclareEndGame =
    !isPreview &&
    gameState &&
    isMyTurn &&
    (gameState.phase === "buy_stock" || gameState.phase === "place_tile") &&
    gameState.chains.length > 0 &&
    (gameState.chains.some((c) => c.size >= 41) || gameState.chains.every((c) => c.isSafe));

  const availableChainsForFounding =
    !isPreview && gameState?.phase === "found_chain"
      ? ["worldwide", "american", "festival", "imperial", "continental", "tower", "luxor"].filter(
          (id) => !gameState.chains.some((c) => c.id === id)
        )
      : [];

  return (
    <div className="flex min-h-screen flex-col bg-stone-100">
      <header className="flex items-center justify-between border-b border-stone-200 bg-white px-6 py-3">
        <Link href="/" className="text-xl font-bold text-stone-800 hover:text-amber-700 transition-colors">
          Acquire
        </Link>
        <div className="flex items-center gap-4">
          <span className={`text-sm ${connected ? "text-green-600" : "text-amber-600"}`}>
            {connected ? "Connected" : "Connecting..."}
          </span>
          <span className="text-sm text-stone-500">
            {isPreview ? "Preview" : `Phase: ${displayState.phase}`}
          </span>
          <div className="flex flex-wrap gap-2">
            {players.map((p) => (
              <div
                key={p.id}
                className={`flex items-center gap-2 rounded-full px-3 py-1 ${
                  currentPlayer?.userId === p.id ? "bg-amber-200" : "bg-stone-100"
                }`}
              >
                {p.image && <img src={p.image} alt="" className="h-6 w-6 rounded-full" />}
                <span className="text-sm font-medium">{p.name}</span>
              </div>
            ))}
          </div>
        </div>
      </header>

      {isPreview && (
        <div className="bg-amber-100 px-6 py-2 text-amber-800 text-sm">
          Preview mode — Start a game with 2+ players to play
        </div>
      )}
      {error && !isPreview && (
        <div className="bg-red-100 px-6 py-2 text-red-800 text-sm">{error}</div>
      )}
      {!isPreview && gameState?.phase === "finished" && gameState.finalScores && (
        <div className="bg-amber-100 px-6 py-3 text-amber-900">
          <p className="font-medium">Game Over!</p>
          <p className="text-sm">
            Winner: {players.find((p) => p.id === [...gameState.finalScores!].sort((a, b) => b.total - a.total)[0]?.userId)?.name ?? "—"} with $
            {Math.max(...gameState.finalScores.map((s) => s.total)).toLocaleString()}
          </p>
          <button
            type="button"
            onClick={() => setActiveTab("scores")}
            className="mt-1 text-sm font-medium text-amber-700 underline hover:no-underline"
          >
            View full scoreboard
          </button>
        </div>
      )}

      <main className="flex flex-1 flex-col p-6">
        <div className="mb-4 flex gap-6">
          <div className="flex-1">
            <div
              className="rounded-2xl border-4 border-amber-900/40 bg-amber-100/80 p-4 shadow-xl"
              style={{
                backgroundImage: "linear-gradient(135deg, rgba(180,140,80,0.15) 0%, transparent 50%), linear-gradient(225deg, rgba(139,90,43,0.1) 0%, transparent 50%)",
              }}
            >
              <div className="flex">
                <div className="w-6 shrink-0" />
                <div className="mb-1 flex flex-1 gap-1">
                  {Array.from({ length: COLS }, (_, i) => (
                    <div key={i} className="flex flex-1 items-center justify-center text-xs font-bold text-amber-900/60">
                      {i + 1}
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-1">
                {ROWS.map((row) => (
                  <div key={row} className="flex items-center gap-1">
                    <span className="w-6 shrink-0 text-center text-xs font-bold text-amber-900/60">{row}</span>
                    <div className="grid flex-1 gap-1" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}>
                      {Array.from({ length: COLS }, (_, i) => i + 1).map((col) => {
                        const tileId = `${col}${row}`;
                        const cell = displayState.board[tileId];
                        const isEmpty = !cell;
                        const hasTile = myPlayer?.hand.includes(tileId);
                        const adjacentToFounded = getAdjacentTiles(tileId).some(
                          (adj) => displayState.board[adj] === "founded"
                        );
                        const hasAdjacentChain = getAdjacentTiles(tileId).some(
                          (adj) => {
                            const v = displayState.board[adj];
                            return v && v !== "founded";
                          }
                        );
                        const allChainsFounded = displayState.chains.length >= 7;
                        const canFoundHere =
                          !hasAdjacentChain && !allChainsFounded && displayState.phase === "place_tile";
                        const canPlace =
                          !isPreview &&
                          isMyTurn &&
                          isEmpty &&
                          hasTile &&
                          selectedTile === tileId &&
                          (displayState.phase === "place_tile"
                            ? hasAdjacentChain || canFoundHere
                            : displayState.phase === "found_chain" && adjacentToFounded);
                        const isPlaceTarget =
                          hasTile &&
                          selectedTile === tileId &&
                          isEmpty &&
                          (displayState.phase === "place_tile"
                            ? hasAdjacentChain || canFoundHere
                            : displayState.phase === "found_chain" && adjacentToFounded);

                        const chain = cell && cell !== "founded" ? displayState.chains.find((c) => c.id === cell) : undefined;
                        const foundingTileId =
                          chain?.foundingTileId ??
                          (chain
                            ? Object.entries(displayState.board)
                                .filter(([, cid]) => cid === chain.id)
                                .map(([t]) => t)
                                .sort()[0]
                            : undefined);
                        const isHQ = !!(chain && (foundingTileId === tileId || chain.size === 1));
                        const isPendingFounding =
                          cell === "founded" && displayState.pendingFoundTileId === tileId;

                        return (
                          <BoardCell
                            key={tileId}
                            tileId={tileId}
                            cellValue={cell}
                            isPlaceTarget={isPlaceTarget}
                            isHQ={isHQ}
                            isPendingFounding={isPendingFounding}
                            onClick={canPlace ? () => handleCellClick(tileId) : undefined}
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <aside className="w-72 rounded-lg bg-white shadow">
            <div className="flex border-b border-stone-200">
              {(["chains", "portfolio", "actions", "log", "scores"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`px-4 py-2 text-sm font-medium capitalize ${
                    activeTab === tab ? "border-b-2 border-amber-600 text-amber-700" : "text-stone-500"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <div className="max-h-64 overflow-y-auto p-4">
              {activeTab === "chains" && (
                <div className="space-y-2">
                  {displayState.chains.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg border-2 p-2.5 shadow-sm"
                      style={{ borderColor: `${c.color}80`, backgroundColor: `${c.color}15` }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div
                            className="h-5 w-5 rounded-md shrink-0 shadow"
                            style={{ backgroundColor: c.color }}
                          />
                          <span className="font-semibold" style={{ color: c.color }}>
                            {c.name}
                          </span>
                        </div>
                        {c.isSafe && (
                          <span className="rounded bg-green-100 px-1.5 py-0.5 text-xs font-medium text-green-700">
                            Safe
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-stone-600">
                        Size: {c.size} · ${c.stockPrice}/share · {c.availableShares} left
                      </p>
                    </div>
                  ))}
                  {displayState.chains.length === 0 && <p className="text-sm text-stone-500">No chains yet</p>}
                </div>
              )}
              {activeTab === "portfolio" && (
                <div className="space-y-3">
                  <div className="rounded bg-stone-50 p-2">
                    <p className="text-xs text-stone-500">Cash</p>
                    <p className="text-lg font-semibold text-stone-800">${(myPlayer?.cash ?? 0).toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="mb-1 text-xs text-stone-500">Shares</p>
                    <div className="space-y-1">
                      {Object.entries(myPlayer?.shares ?? {}).map(([id, count]) =>
                        count > 0 ? (
                          <div key={id} className="flex items-center justify-between rounded border border-stone-100 px-2 py-1">
                            <span className="text-sm">{CHAIN_INFO[id as keyof typeof CHAIN_INFO]?.name ?? id}</span>
                            <span className="font-medium">{count}</span>
                          </div>
                        ) : null
                      )}
                      {Object.values(myPlayer?.shares ?? {}).every((c) => c <= 0) && (
                        <p className="text-sm text-stone-400">No shares yet</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
              {activeTab === "actions" && (
                <div className="space-y-3">
                  {displayState.phase === "found_chain" && isMyTurn && !isPreview && (
                    <div>
                      <p className="mb-2 text-sm font-medium">Choose chain to found:</p>
                      <div className="flex flex-wrap gap-2">
                        {availableChainsForFounding.map((id) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => handleFoundChain(id)}
                            className="rounded bg-amber-600 px-3 py-1 text-sm text-white hover:bg-amber-700"
                          >
                            {CHAIN_INFO[id as keyof typeof CHAIN_INFO]?.name ?? id}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={handleCancelFound}
                        className="mt-2 text-sm text-stone-500 underline hover:text-stone-700"
                      >
                        Cancel — choose a different tile
                      </button>
                    </div>
                  )}
                  {displayState.phase === "buy_stock" && isMyTurn && !isPreview && (
                    <div>
                      <p className="mb-2 text-sm font-medium">
                        Buy shares <span className="text-amber-600">{(gameState?.stocksBoughtThisTurn ?? 0)}/3</span>
                      </p>
                      {displayState.chains
                        .filter((c) => c.availableShares > 0)
                        .map((c) => (
                          <div key={c.id} className="mb-2 flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-sm">
                              {c.name} (${c.stockPrice})
                              <span
                                className="inline-flex items-center rounded px-1 py-0.5 text-[10px] font-bold text-white"
                                style={{ backgroundColor: c.color }}
                                title="Headquarters"
                              >
                                HQ
                              </span>
                            </span>
                            <div className="flex gap-1">
                              {[1, 2, 3].map((n) => (
                                <button
                                  key={n}
                                  type="button"
                                  onClick={() => handleBuyStock(c.id, n)}
                                  disabled={
                                    (displayState.stocksBoughtThisTurn ?? 0) + n > 3 ||
                                    c.availableShares < n ||
                                    (myPlayer?.cash ?? 0) < c.stockPrice * n
                                  }
                                  className="rounded bg-stone-200 px-2 py-0.5 text-xs hover:bg-stone-300 disabled:opacity-50"
                                >
                                  {n}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      <button
                        type="button"
                        onClick={handleSkipBuy}
                        className="mt-2 rounded bg-stone-300 px-3 py-1 text-sm hover:bg-stone-400"
                      >
                        Skip
                      </button>
                    </div>
                  )}
                  {canDeclareEndGame && (
                    <button
                      type="button"
                      onClick={handleDeclareEndGame}
                      className="mb-3 w-full rounded bg-amber-600 px-3 py-2 text-sm font-medium text-white hover:bg-amber-700"
                    >
                      Declare Game Over
                    </button>
                  )}
                  {displayState.phase === "place_tile" && !isMyTurn && !isPreview && (
                    <p className="text-sm text-stone-500">Waiting for {currentPlayer && players.find((p) => p.id === currentPlayer.userId)?.name}...</p>
                  )}
                  {displayState.phase === "merger" && !isPreview && gameState?.mergerState && (
                    <MergerPanel
                      mergerState={gameState.mergerState}
                      gameState={gameState}
                      currentUserId={currentUserId}
                      players={players}
                      onSurvivor={handleMergerSurvivor}
                      onTrade={handleMergerTrade}
                      onSell={handleMergerSell}
                      onKeep={handleMergerKeep}
                    />
                  )}
                </div>
              )}
              {activeTab === "scores" && (
                <div className="space-y-3">
                  {displayState.phase === "finished" && gameState?.finalScores ? (
                    <Scoreboard scores={gameState.finalScores} players={players} />
                  ) : (
                    <p className="text-sm text-stone-500">Game not finished yet</p>
                  )}
                </div>
              )}
              {activeTab === "log" && (
                <div className="space-y-1 text-xs">
                  {events.length === 0 && <p className="text-stone-500">No events yet</p>}
                  {[...events].reverse().slice(0, 20).map((e, i) => (
                    <p key={i} className="text-stone-600">
                      {typeof e === "object" && e && "type" in e
                        ? `${(e as { type?: string }).type} ${JSON.stringify((e as { payload?: unknown }).payload ?? "")}`
                        : String(e)}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>

        <div className="rounded-xl border-2 border-amber-800/30 bg-gradient-to-b from-amber-50 to-amber-100/50 p-5 shadow-lg">
          {!isPreview &&
            isMyTurn &&
            displayState.phase === "buy_stock" && (
            <div className="mb-4 rounded-lg border-2 border-amber-600/50 bg-amber-200/60 p-3">
              <p className="text-sm font-semibold text-amber-900">
                Your turn — buy shares or skip in the <strong>Actions</strong> panel
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("actions")}
                className="mt-2 rounded bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-700"
              >
                Go to Actions
              </button>
            </div>
          )}
          {!isPreview &&
            isMyTurn &&
            displayState.phase === "merger" &&
            gameState?.mergerState &&
            (gameState.players[gameState.mergerState.mergemakerIndex]?.userId === currentUserId ||
              gameState.players[gameState.mergerState.resolvingPlayerIndex]?.userId === currentUserId) && (
            <div className="mb-4 rounded-lg border-2 border-amber-600/50 bg-amber-200/60 p-3">
              <p className="text-sm font-semibold text-amber-900">
                Your turn — resolve merger in the <strong>Actions</strong> panel
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("actions")}
                className="mt-2 rounded bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-700"
              >
                Go to Actions
              </button>
            </div>
          )}
          {!isPreview && !isMyTurn && (
            <div className="mb-4 rounded-lg border border-stone-300 bg-stone-100 p-3">
              <p className="text-sm text-stone-600">
                Waiting for {(currentPlayer && players.find((p) => p.id === currentPlayer.userId)?.name) ?? "opponent"}...
              </p>
            </div>
          )}
          {!isPreview &&
            isMyTurn &&
            displayState.phase === "place_tile" &&
            gameState &&
            !hasValidPlacement(gameState, currentUserId) && (
            <div className="mb-4 rounded-lg border-2 border-amber-600/50 bg-amber-200/60 p-3">
              <p className="mb-2 text-sm font-semibold text-amber-900">
                No valid placement — discard a tile to draw a new one:
              </p>
              <div className="flex flex-wrap gap-2">
                {myPlayer?.hand.map((tileId) => (
                  <button
                    key={tileId}
                    type="button"
                    onClick={() => handleDiscardTile(tileId)}
                    className="rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-white shadow hover:bg-amber-700"
                  >
                    Discard {tileId}
                  </button>
                ))}
              </div>
            </div>
          )}
          <h3 className="mb-3 text-sm font-semibold text-amber-900/80">Your tiles</h3>
          <div className="flex flex-wrap justify-center gap-3">
            {myPlayer?.hand.map((tileId) => (
              <div key={tileId} className="flex flex-col items-center gap-1">
                <TilePiece
                  tileId={tileId}
                  size="md"
                  selected={selectedTile === tileId}
                  disabled={
                    isPreview ||
                    !isMyTurn ||
                    (displayState.phase !== "place_tile" && displayState.phase !== "found_chain")
                  }
                  onClick={() => setSelectedTile(selectedTile === tileId ? null : tileId)}
                />
                {!isPreview &&
                  isMyTurn &&
                  displayState.phase === "place_tile" &&
                  gameState &&
                  !hasValidPlacement(gameState, currentUserId) && (
                  <button
                    type="button"
                    onClick={() => handleDiscardTile(tileId)}
                    className="rounded bg-amber-600/80 px-2 py-1 text-xs font-medium text-white hover:bg-amber-700"
                  >
                    Discard & draw
                  </button>
                )}
              </div>
            ))}
          </div>
          {selectedTile &&
            (displayState.phase === "place_tile" || displayState.phase === "found_chain") &&
            !isPreview && (
              <p className="mt-3 text-center text-sm text-amber-900/70">
                {displayState.phase === "found_chain"
                  ? `Selected ${selectedTile} — click the matching cell next to your founding tile to add it`
                  : displayState.chains.length >= 7
                    ? `Selected ${selectedTile} — place next to an existing chain`
                    : `Selected ${selectedTile} — click the matching cell on the board to place`}
              </p>
            )}
          {displayState.chains.length >= 7 &&
            displayState.phase === "place_tile" &&
            !isPreview && (
              <p className="mt-2 text-center text-xs text-amber-800/60">
                All 7 chains are on the board — you must place tiles next to existing chains to grow or merge them.
              </p>
            )}
        </div>
      </main>
    </div>
  );
}
