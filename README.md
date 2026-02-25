# Acquire - Multiplayer Board Game

A modern web-based multiplayer version of the classic Acquire board game.

## Tech Stack

- **Next.js 14+** (App Router), TypeScript, Tailwind CSS
- **Prisma** + PostgreSQL
- **NextAuth** (Google + Email magic link)
- **Socket.IO** for realtime multiplayer
- **Zod** for validation
- **Vitest** for engine tests

## Prerequisites

- Node.js 18+
- PostgreSQL (local or cloud)
- (Optional) Google OAuth credentials for sign-in
- (Optional) Resend API key for email magic link

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Environment variables

Copy `.env.example` to `.env.local` and configure:

```bash
cp .env.example .env.local
```

Required variables:

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string, e.g. `postgresql://user:password@localhost:5432/acquiregame` |
| `AUTH_SECRET` | Generate with `openssl rand -base64 32` |
| `AUTH_URL` | Your app URL, e.g. `http://localhost:3000` |

For Google sign-in:

| Variable | Description |
|----------|-------------|
| `AUTH_GOOGLE_ID` | Google OAuth client ID |
| `AUTH_GOOGLE_SECRET` | Google OAuth client secret |

For email magic link (Resend):

| Variable | Description |
|----------|-------------|
| `AUTH_RESEND_KEY` | Resend API key from [resend.com](https://resend.com) |
| `AUTH_RESEND_FROM` | Verified sender email, e.g. `noreply@yourdomain.com` |

### 3. Database

Create the database (if needed):

```bash
createdb acquiregame
```

Run migrations:

```bash
npx prisma migrate dev
```

### 4. Run development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── api/               # API routes (auth, rooms)
│   ├── game/[roomId]/     # Game table
│   └── rooms/             # Lobby, create room
├── auth.ts                # NextAuth config
├── lib/
│   ├── prisma.ts          # Prisma client
│   ├── rooms.ts           # Room CRUD
│   ├── socket-client.ts   # Client Socket.IO
│   └── socket-server.ts   # Server Socket.IO handlers
└── types/
```

## Game Flow

1. **Sign in** - Google or email magic link
2. **Create room** - Generates unique invite URL
3. **Share link** - Others join via invite URL
4. **Ready up** - Players toggle ready; host starts when 2+ ready
5. **Play** - Full Acquire game (see `/docs/rules.md`)

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server with Socket.IO |
| `npm run build` | Build for production |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npx prisma migrate dev` | Run migrations |
| `npx prisma studio` | Open Prisma Studio |

## Documentation

- **[NEXT_STEPS.md](./NEXT_STEPS.md)** – Instructions for continuing development (Phases 2–5)
- [Rules & Assumptions](/docs/rules.md)
- [Engine State Machine](/docs/engine.md)
