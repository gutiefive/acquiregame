import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { setReady } from "@/lib/rooms";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const isReady = body.isReady ?? true;

  const room = await setReady(roomId, session.user.id, isReady);
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  return NextResponse.json(room);
}
