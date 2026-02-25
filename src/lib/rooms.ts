import { prisma } from "./prisma";
import { nanoid } from "nanoid";

export async function createRoom(hostId: string) {
  const room = await prisma.room.create({
    data: {
      hostId,
      status: "lobby",
    },
    include: {
      host: {
        select: { id: true, name: true, image: true, email: true },
      },
    },
  });

  await prisma.roomPlayer.create({
    data: {
      roomId: room.id,
      userId: hostId,
      seatIndex: 0,
      isReady: true,
    },
  });

  return room;
}

export async function getRoom(roomId: string) {
  return prisma.room.findUnique({
    where: { id: roomId },
    include: {
      host: {
        select: { id: true, name: true, image: true, email: true },
      },
      players: {
        include: {
          user: {
            select: { id: true, name: true, image: true, email: true },
          },
        },
        orderBy: { seatIndex: "asc" },
      },
    },
  });
}

export async function joinRoom(roomId: string, userId: string) {
  const room = await getRoom(roomId);
  if (!room) return null;
  if (room.status !== "lobby") return null;

  const existing = await prisma.roomPlayer.findUnique({
    where: { roomId_userId: { roomId, userId } },
  });
  if (existing) {
    await prisma.roomPlayer.update({
      where: { id: existing.id },
      data: { isConnected: true },
    });
    return getRoom(roomId);
  }

  const maxSeat = await prisma.roomPlayer.aggregate({
    where: { roomId },
    _max: { seatIndex: true },
  });
  const seatIndex = (maxSeat._max.seatIndex ?? -1) + 1;

  if (seatIndex >= 6) return null; // max 6 players

  await prisma.roomPlayer.create({
    data: {
      roomId,
      userId,
      seatIndex,
      isReady: false,
      isConnected: true,
    },
  });

  return getRoom(roomId);
}

export async function setReady(roomId: string, userId: string, isReady: boolean) {
  await prisma.roomPlayer.updateMany({
    where: { roomId, userId },
    data: { isReady },
  });
  return getRoom(roomId);
}

export async function setConnected(roomId: string, userId: string, isConnected: boolean) {
  await prisma.roomPlayer.updateMany({
    where: { roomId, userId },
    data: { isConnected },
  });
  return getRoom(roomId);
}

export function getInviteUrl(roomId: string, baseUrl: string) {
  return `${baseUrl}/rooms/${roomId}`;
}
