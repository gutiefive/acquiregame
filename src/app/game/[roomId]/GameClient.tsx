"use client";

import { useEffect, useState } from "react";
import { createSocket } from "@/lib/socket-client";

type Player = {
  id: string;
  name: string | null;
  image: string | null;
  seatIndex: number;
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
  const [socket, setSocket] = useState<ReturnType<typeof createSocket> | null>(
    null
  );
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const s = createSocket(roomId, currentUserId);
    setSocket(s);

    s.on("connect", () => setConnected(true));
    s.on("disconnect", () => setConnected(false));

    s.on("game:state", (_state: unknown) => {
      // Phase 2: update game state
    });

    s.on("game:events", (_events: unknown) => {
      // Phase 2: append to event log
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

  return (
    <div className="flex min-h-screen flex-col bg-stone-100">
      <header className="flex items-center justify-between border-b border-stone-200 bg-white px-6 py-3">
        <h1 className="text-xl font-bold text-stone-800">Acquire</h1>
        <div className="flex items-center gap-4">
          <span
            className={`text-sm ${connected ? "text-green-600" : "text-amber-600"}`}
          >
            {connected ? "Connected" : "Connecting..."}
          </span>
          <div className="flex gap-2">
            {players.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-2 rounded-full bg-stone-100 px-3 py-1"
              >
                {p.image && (
                  <img
                    src={p.image}
                    alt=""
                    className="h-6 w-6 rounded-full"
                  />
                )}
                <span className="text-sm font-medium">{p.name}</span>
              </div>
            ))}
          </div>
        </div>
      </header>

      <main className="flex flex-1 p-6">
        <div className="flex-1 rounded-lg bg-white p-6 shadow">
          <div className="flex h-96 items-center justify-center text-stone-500">
            Game board (Phase 2+)
          </div>
        </div>
        <aside className="ml-6 w-64 rounded-lg bg-white p-4 shadow">
          <h2 className="mb-3 font-medium text-stone-700">Event Log</h2>
          <p className="text-sm text-stone-500">Waiting for game to start...</p>
        </aside>
      </main>
    </div>
  );
}
