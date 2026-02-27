"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSocket } from "@/lib/socket-client";
import type { Room } from "@/types/room";

export function LobbyClient({
  room: initialRoom,
  currentUserId,
  inviteUrl,
}: {
  room: Room;
  currentUserId: string;
  inviteUrl: string;
}) {
  const [room, setRoom] = useState(initialRoom);
  const [copied, setCopied] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setRoom(initialRoom);
  }, [initialRoom]);

  useEffect(() => {
    const socket = createSocket(room.id, currentUserId);

    socket.on("room:state", (state: Room) => {
      setRoom(state);
    });

    socket.on("connect", () => {
      socket.emit("room:join");
    });

    return () => {
      socket.disconnect();
    };
  }, [room.id, currentUserId]);

  const toggleReady = async () => {
    const player = room.players.find((p) => p.userId === currentUserId);
    if (!player) return;
    const newReady = !player.isReady;
    await fetch(`/api/rooms/${room.id}/ready`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isReady: newReady }),
    });
  };

  const copyInviteLink = () => {
    navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isHost = room.hostId === currentUserId;
  const readyCount = room.players.filter((p) => p.isReady).length;
  const canStart = isHost && readyCount >= 2 && room.status === "lobby";

  const startGame = async () => {
    if (!canStart) return;
    const res = await fetch(`/api/rooms/${room.id}/start`, { method: "POST" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      alert(data.error ?? "Failed to start game");
      return;
    }
    router.push(`/game/${room.id}`);
  };

  const addAI = async () => {
    const res = await fetch(`/api/rooms/${room.id}/add-ai`, { method: "POST" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      alert(data.error ?? "Failed to add AI");
      return;
    }
    const updated = await res.json();
    setRoom(updated);
  };

  const aiCount = room.players.filter((p) => p.userId.startsWith("ai-bot-")).length;

  return (
    <div className="flex min-h-screen flex-col bg-stone-100 p-8">
      <div className="mx-auto w-full max-w-2xl">
        <h1 className="mb-6 text-2xl font-bold text-stone-800">Room Lobby</h1>

        <div className="mb-6 rounded-lg bg-white p-4 shadow">
          <h2 className="mb-2 font-medium text-stone-700">Invite Link</h2>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={inviteUrl}
              className="flex-1 rounded border border-stone-300 px-3 py-2 text-sm"
            />
            <button
              onClick={copyInviteLink}
              className="rounded bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800"
            >
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
        </div>

        <div className="mb-6 rounded-lg bg-white p-4 shadow">
          <h2 className="mb-3 font-medium text-stone-700">Players ({room.players.length}/6)</h2>
          <ul className="space-y-2">
            {room.players.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between rounded border border-stone-200 p-2"
              >
                <div className="flex items-center gap-2">
                  {p.user.image && (
                    <img
                      src={p.user.image}
                      alt=""
                      className="h-8 w-8 rounded-full"
                    />
                  )}
                  <span className="font-medium">
                    {p.user.name ?? p.user.email ?? "Anonymous"}
                    {p.userId === room.hostId && (
                      <span className="ml-1 text-xs text-amber-700">(Host)</span>
                    )}
                  </span>
                  {!p.isConnected && (
                    <span className="text-xs text-stone-400">(disconnected)</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-sm ${p.isReady ? "text-green-600" : "text-stone-400"}`}
                  >
                    {p.isReady ? "Ready" : "Not ready"}
                  </span>
                  {p.userId === currentUserId && (
                    <button
                      onClick={toggleReady}
                      className="rounded bg-stone-200 px-3 py-1 text-sm hover:bg-stone-300"
                    >
                      {p.isReady ? "Unready" : "Ready"}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>

        {isHost && room.players.length < 6 && (
          <button
            onClick={addAI}
            className="mb-4 w-full rounded-lg border border-stone-300 py-2 font-medium text-stone-600 hover:bg-stone-50"
          >
            + Add AI Opponent {aiCount > 0 && `(${aiCount})`}
          </button>
        )}

        {canStart && (
          <button
            onClick={startGame}
            className="w-full rounded-lg bg-amber-700 py-3 font-medium text-white hover:bg-amber-800"
          >
            Start Game
          </button>
        )}

        {isHost && readyCount < 2 && (
          <p className="text-center text-sm text-stone-500">
            Need at least 2 players ready to start
          </p>
        )}

        <Link
          href={`/game/${room.id}`}
          className="mt-4 block w-full rounded-lg border border-stone-300 py-3 text-center font-medium text-stone-600 hover:bg-stone-100"
        >
          Preview Board UI
        </Link>
      </div>
    </div>
  );
}
