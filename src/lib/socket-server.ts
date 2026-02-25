import { Server as SocketServer } from "socket.io";
import { getRoom, setConnected } from "./rooms";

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

    setConnected(roomId, userId, true).then(() => broadcastRoomState());

    socket.on("disconnect", async () => {
      await setConnected(roomId, userId, false);
      await broadcastRoomState();
    });

    socket.on("room:join", async () => {
      await setConnected(roomId, userId, true);
      await broadcastRoomState();
    });

    socket.on("action:request", (payload: unknown) => {
      // Phase 2+: game actions - for now just acknowledge
      // Server will validate and apply in game engine
      socket.emit("action:rejected", {
        error: "Game not started yet",
      });
    });

    socket.on("game:request_state", async () => {
      // On reconnect, client requests latest snapshot
      // Phase 2+: emit game:state
      const room = await getRoom(roomId);
      if (room?.status === "playing") {
        // Will be implemented in Phase 2 with game state
        // io.to(roomId).emit("game:state", gameState);
      }
    });
  });
}
