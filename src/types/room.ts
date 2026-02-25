export type RoomPlayer = {
  id: string;
  roomId: string;
  userId: string;
  seatIndex: number;
  isReady: boolean;
  isConnected: boolean;
  user: {
    id: string;
    name: string | null;
    email: string | null;
    image: string | null;
  };
};

export type Room = {
  id: string;
  hostId: string;
  status: string;
  createdAt: Date;
  host: {
    id: string;
    name: string | null;
    email: string | null;
    image: string | null;
  };
  players: RoomPlayer[];
};
