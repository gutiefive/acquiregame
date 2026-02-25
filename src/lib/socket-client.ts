"use client";

import { io, Socket } from "socket.io-client";

const SOCKET_PATH = "/api/socketio";

export function createSocket(roomId: string, userId: string): Socket {
  return io({
    path: SOCKET_PATH,
    auth: { roomId, userId },
    autoConnect: true,
  });
}
