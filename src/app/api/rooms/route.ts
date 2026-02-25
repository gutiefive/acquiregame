import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { createRoom } from "@/lib/rooms";

export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const room = await createRoom(session.user.id);
  return NextResponse.json(room);
}
