import { Server as SocketServer } from "socket.io";
import { getRoom, setConnected } from "./rooms";
import { prisma } from "./prisma";
import type { GameState } from "./engine/types";
import { actionSchema } from "./engine/actions";
import { validateAction } from "./engine/validate";
import { applyAction } from "./engine/reducer";
import { isAIPlayer, getValidatedAIAction } from "./ai";

const AI_DELAY_MS = 500;

async function runAITurn(io: SocketServer, roomId: string): Promise<void> {
  await new Promise((r) => setTimeout(r, AI_DELAY_MS));
  const game = await prisma.game.findUnique({ where: { roomId } });
  if (!game) return;
  const state = JSON.parse(game.stateJson) as GameState;
  if (state.phase === "finished") return;
  const actingPlayer =
    state.phase === "merger" && state.mergerState
      ? state.players[state.mergerState.resolvingPlayerIndex]
      : state.players[state.currentPlayerIndex];
  if (!actingPlayer || !isAIPlayer(actingPlayer.userId)) return;

  const action = getValidatedAIAction(state, actingPlayer.userId);
  if (!action) return;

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

      const parseResult = actionSchema.safeParse(payload);
      if (!parseResult.success) {
        const errMsg =
          parseResult.error.issues?.[0]?.message ??
          parseResult.error.message ??
          "Invalid action";
        socket.emit("action:rejected", { error: errMsg });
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
