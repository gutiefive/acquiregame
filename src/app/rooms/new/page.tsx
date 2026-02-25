import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { createRoom } from "@/lib/rooms";
import Link from "next/link";

export default async function NewRoomPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/");
  }

  const room = await createRoom(session.user.id);
  redirect(`/rooms/${room.id}`);
}
