import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getRoom } from "@/lib/rooms";
import { prisma } from "@/lib/prisma";

const AI_USER_IDS = ["ai-bot-0", "ai-bot-1", "ai-bot-2", "ai-bot-3", "ai-bot-4", "ai-bot-5"] as const;

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const room = await getRoom(roomId);
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  if (room.hostId !== session.user.id) {
    return NextResponse.json({ error: "Only host can add AI" }, { status: 403 });
  }

  if (room.status !== "lobby") {
    return NextResponse.json({ error: "Game already started" }, { status: 400 });
  }

  const existingUserIds = new Set(room.players.map((p) => p.userId));
  const availableAiId = AI_USER_IDS.find((id) => !existingUserIds.has(id));
  if (!availableAiId) {
    return NextResponse.json({ error: "Room is full (6 players max)" }, { status: 400 });
  }

  const maxSeat = room.players.reduce((max, p) => Math.max(max, p.seatIndex), -1);
  const seatIndex = maxSeat + 1;

  await prisma.$transaction([
    prisma.user.upsert({
      where: { id: availableAiId },
      create: {
        id: availableAiId,
        name: `AI Opponent ${room.players.filter((p) => p.userId.startsWith("ai-bot-")).length + 1}`,
      },
      update: {},
    }),
    prisma.roomPlayer.create({
      data: {
        roomId,
        userId: availableAiId,
        seatIndex,
        isReady: true,
        isConnected: true,
      },
    }),
  ]);

  const updatedRoom = await getRoom(roomId);
  return NextResponse.json(updatedRoom);
}
