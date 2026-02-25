import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getRoom, setReady } from "@/lib/rooms";
import { prisma } from "@/lib/prisma";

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
    return NextResponse.json({ error: "Only host can start" }, { status: 403 });
  }

  if (room.status !== "lobby") {
    return NextResponse.json(
      { error: "Game already started" },
      { status: 400 }
    );
  }

  const readyCount = room.players.filter((p) => p.isReady).length;
  if (readyCount < 2) {
    return NextResponse.json(
      { error: "Need at least 2 players ready" },
      { status: 400 }
    );
  }

  // Phase 2: Create actual game state via engine
  // For Phase 1 MVP: create placeholder game state
  const initialState = {
    phase: "lobby",
    players: room.players.map((p, i) => ({
      userId: p.userId,
      seatIndex: i,
      cash: 6000,
      shares: {} as Record<string, number>,
      hand: [] as string[],
    })),
    board: {} as Record<string, string>,
    chains: [] as unknown[],
    tileBag: [] as string[],
    currentPlayerIndex: 0,
  };

  await prisma.$transaction([
    prisma.room.update({
      where: { id: roomId },
      data: { status: "playing" },
    }),
    prisma.game.upsert({
      where: { roomId },
      create: {
        roomId,
        status: "playing",
        stateJson: JSON.stringify(initialState),
      },
      update: {
        status: "playing",
        stateJson: JSON.stringify(initialState),
      },
    }),
  ]);

  return NextResponse.json({ ok: true });
}
