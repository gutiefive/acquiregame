import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { joinRoom } from "@/lib/rooms";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const room = await joinRoom(roomId, session.user.id);
  if (!room) {
    return NextResponse.json(
      { error: "Room not found or full or game already started" },
      { status: 400 }
    );
  }

  return NextResponse.json(room);
}
