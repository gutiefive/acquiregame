import { Server as SocketServer } from "socket.io";
import { getRoom, setConnected } from "./rooms";
import { prisma } from "./prisma";
import type { GameState } from "./engine/types";
import { actionSchema } from "./engine/actions";
import { validateAction } from "./engine/validate";
import { applyAction } from "./engine/reducer";
import { isAIPlayer, getValidatedAIAction } from "./ai";

const AI_DELAY_MS = 500;
const AI_RETRY_DELAY_MS = 1000;

async function runAITurn(io: SocketServer, roomId: string, retryCount = 0): Promise<void> {
  const game = await prisma.game.findUnique({ where: { roomId } });
  const preState = game ? (JSON.parse(game.stateJson) as GameState) : null;
  const isQuickPhase =
    preState?.phase === "found_chain" ||
    preState?.phase === "buy_stock" ||
    preState?.phase === "place_tile" ||
    preState?.phase === "merger";
  const delay = isQuickPhase ? 0 : retryCount > 0 ? AI_RETRY_DELAY_MS : AI_DELAY_MS;
  await new Promise((r) => setTimeout(r, delay));
  const gameAfter = await prisma.game.findUnique({ where: { roomId } });
  if (!gameAfter) return;
  const state = JSON.parse(gameAfter.stateJson) as GameState;
  if (state.phase === "finished") return;
  const actingPlayer =
    state.phase === "merger" && state.mergerState
      ? state.players[
          state.mergerState.survivorChainId === null
            ? state.mergerState.mergemakerIndex
            : state.mergerState.resolvingPlayerIndex
        ]
      : state.players[state.currentPlayerIndex];
  if (!actingPlayer || !isAIPlayer(actingPlayer.userId)) return;

  const action = getValidatedAIAction(state, actingPlayer.userId);
  if (!action) {
    if (retryCount < 5) {
      setImmediate(() => runAITurn(io, roomId, retryCount + 1));
    }
    return;
  }

  const { state: nextState, events } = applyAction(state, action, actingPlayer.userId);
  if (events.some((e) => e.type === "error")) return;

  await prisma.game.update({
    where: { roomId },
    data: { stateJson: JSON.stringify(nextState) },
  });

  let seq = 0;
  const lastEvent = await prisma.gameEvent.findFirst({
    where: { roomId },
    orderBy: { seq: "desc" },
  });
  if (lastEvent) seq = lastEvent.seq;
  for (const ev of events) {
    seq++;
    await prisma.gameEvent.create({
      data: { roomId, seq, type: ev.type, payloadJson: JSON.stringify(ev.payload ?? {}) },
    });
  }

  io.to(roomId).emit("game:state", nextState);
  if (events.length) io.to(roomId).emit("game:events", events);
  setImmediate(() => runAITurn(io, roomId));
}

export function setupSocketHandlers(io: SocketServer) {
  io.on("connection", (socket) => {
    const roomId = socket.handshake.auth?.roomId as string | undefined;
    const userId = socket.handshake.auth?.userId as string | undefined;

    if (!roomId || !userId) {
      socket.disconnect(true);
      return;
    }

    socket.join(roomId);

    const broadcastRoomState = async () => {
      const room = await getRoom(roomId);
      if (room) {
        io.to(roomId).emit("room:state", room);
      }
    };

    const broadcastGameState = async (state: GameState, events?: unknown[]) => {
      io.to(roomId).emit("game:state", state);
      if (events?.length) {
        io.to(roomId).emit("game:events", events);
      }
    };

    setConnected(roomId, userId, true).then(() => broadcastRoomState());

    socket.on("disconnect", async () => {
      await setConnected(roomId, userId, false);
      await broadcastRoomState();
    });

    socket.on("room:join", async () => {
      await setConnected(roomId, userId, true);
      await broadcastRoomState();
    });

    socket.on("action:request", async (payload: unknown) => {
      const room = await getRoom(roomId);
      if (room?.status !== "playing") {
        socket.emit("action:rejected", { error: "Game not started" });
        return;
      }

      let raw: unknown = payload;
      if (typeof payload === "string") {
        try {
          raw = JSON.parse(payload) as unknown;
        } catch {
          raw = payload;
        }
      } else if (Array.isArray(payload)) {
        raw = payload[0];
      }
      const p = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
      const actionType = typeof p?.type === "string" ? p.type.trim().toLowerCase() : "";

      let parseResult: { success: true; data: unknown } | { success: false; error: { issues?: Array<{ path: (string | number)[]; message: string }> } };
      if (actionType === "discard_tile") {
        const tileId = typeof p?.tileId === "string" ? p.tileId.trim() : p?.tileId != null ? String(p.tileId).trim() : "";
        if (tileId.length > 0) {
          parseResult = { success: true, data: { type: "discard_tile" as const, tileId } };
        } else {
          parseResult = { success: false, error: { issues: [{ path: ["tileId"], message: "tileId is required" }] } };
        }
      } else {
        parseResult = actionSchema.safeParse(raw ?? payload) as typeof parseResult;
      }

      if (!parseResult.success) {
        const err = parseResult.error as { issues?: Array<{ path: (string | number)[]; message: string }> };
        const firstIssue = err?.issues?.[0];
        const errMsg = firstIssue?.message ?? "Invalid action format";
        const fullError =
          err?.issues?.length > 0
            ? "Action rejected: " + err.issues.map((i) => `${i.path.join(".") || "root"}: ${i.message}`).join("; ")
            : "Action rejected: " + errMsg;
        socket.emit("action:rejected", { error: fullError });
        return;
      }

      const game = await prisma.game.findUnique({
        where: { roomId },
      });
      if (!game) {
        socket.emit("action:rejected", { error: "Game not found" });
        return;
      }

      const state = JSON.parse(game.stateJson) as GameState;
      const validation = validateAction(state, parseResult.data, userId);
      if (!validation.ok) {
        socket.emit("action:rejected", { error: validation.error });
        return;
      }

      const { state: nextState, events } = applyAction(
        state,
        parseResult.data,
        userId
      );

      if (events.some((e) => e.type === "error")) {
        socket.emit("action:rejected", {
          error: events.find((e) => e.type === "error")?.payload ?? "Action failed",
        });
        return;
      }

      await prisma.game.update({
        where: { roomId },
        data: { stateJson: JSON.stringify(nextState) },
      });

      let seq = 0;
      const lastEvent = await prisma.gameEvent.findFirst({
        where: { roomId },
        orderBy: { seq: "desc" },
      });
      if (lastEvent) seq = lastEvent.seq;

      for (const ev of events) {
        seq++;
        await prisma.gameEvent.create({
          data: {
            roomId,
            seq,
            type: ev.type,
            payloadJson: JSON.stringify(ev.payload ?? {}),
          },
        });
      }

      await broadcastGameState(nextState, events);
      setImmediate(() => runAITurn(io, roomId));
    });

    socket.on("game:request_state", async () => {
      const room = await getRoom(roomId);
      if (room?.status !== "playing") return;

      const game = await prisma.game.findUnique({
        where: { roomId },
      });
      if (game) {
        const state = JSON.parse(game.stateJson) as GameState;
        socket.emit("game:state", state);
        setImmediate(() => runAITurn(io, roomId));
      }
    });

    socket.on("ai:request_turn", async () => {
      const room = await getRoom(roomId);
      if (room?.status !== "playing") return;
      setImmediate(() => runAITurn(io, roomId));
    });
  });
}
