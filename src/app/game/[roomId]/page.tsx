import { redirect, notFound } from "next/navigation";
import { auth } from "@/auth";
import { getRoom } from "@/lib/rooms";
import { GameClient } from "./GameClient";

export default async function GamePage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/");
  }

  const room = await getRoom(roomId);
  if (!room) {
    notFound();
  }

  const player = room.players.find((p) => p.userId === session.user.id);
  if (!player) {
    redirect(`/rooms/${roomId}`);
  }

  return (
    <GameClient
      roomId={roomId}
      currentUserId={session.user.id}
      players={room.players.map((p) => ({
        id: p.userId,
        name: p.user.name ?? p.user.email ?? "Anonymous",
        image: p.user.image,
        seatIndex: p.seatIndex,
      }))}
    />
  );
}
