import { redirect, notFound } from "next/navigation";
import { auth } from "@/auth";
import { getRoom } from "@/lib/rooms";
import { LobbyClient } from "./LobbyClient";

export default async function RoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/");
  }

  let room = await getRoom(roomId);
  if (!room) {
    notFound();
  }

  const isInRoom = room.players.some((p) => p.userId === session.user.id);
  if (!isInRoom && room.status === "lobby") {
    const { joinRoom } = await import("@/lib/rooms");
    room = await joinRoom(roomId, session.user.id);
    if (!room) notFound();
  } else if (!isInRoom) {
    redirect("/");
  }

  const baseUrl = process.env.AUTH_URL ?? "http://localhost:3000";
  const inviteUrl = `${baseUrl}/rooms/${roomId}`;

  return (
    <LobbyClient
      room={room}
      currentUserId={session.user.id}
      inviteUrl={inviteUrl}
    />
  );
}
