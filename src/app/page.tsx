import Link from "next/link";
import { auth, signIn } from "@/auth";

export default async function HomePage() {
  const session = await auth();

  if (session?.user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-stone-100 p-8">
        <div className="flex items-center gap-3">
          {session.user.image && (
            <img
              src={session.user.image}
              alt=""
              className="h-12 w-12 rounded-full"
            />
          )}
          <div>
            <p className="font-medium text-stone-800">
              {session.user.name ?? session.user.email ?? "Player"}
            </p>
            <p className="text-sm text-stone-500">{session.user.email}</p>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <Link
            href="/rooms/new"
            className="rounded-lg bg-amber-700 px-6 py-3 font-medium text-white transition hover:bg-amber-800"
          >
            Create Room
          </Link>
          <form
            action={async () => {
              "use server";
              const { signOut } = await import("@/auth");
              await signOut();
            }}
          >
            <button
              type="submit"
              className="rounded-lg border border-stone-300 px-6 py-3 font-medium text-stone-700 transition hover:bg-stone-200"
            >
              Sign Out
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-stone-100 p-8">
      <h1 className="text-4xl font-bold text-stone-800">Acquire</h1>
      <p className="text-center text-stone-600">
        The classic hotel mergers board game. Sign in to create or join a room.
      </p>
      <div className="flex flex-col gap-3">
        {process.env.AUTH_GOOGLE_ID && (
          <form
            action={async () => {
              "use server";
              await signIn("google");
            }}
          >
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-stone-800 px-6 py-3 font-medium text-white transition hover:bg-stone-900"
            >
              Sign in with Google
            </button>
          </form>
        )}
        {process.env.AUTH_RESEND_KEY && (
          <form
            action={async () => {
              "use server";
              await signIn("resend");
            }}
          >
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-stone-300 px-6 py-3 font-medium text-stone-700 transition hover:bg-stone-200"
            >
              Sign in with Email (Magic Link)
            </button>
          </form>
        )}
        {!process.env.AUTH_GOOGLE_ID && !process.env.AUTH_RESEND_KEY && (
          <p className="rounded-lg bg-amber-100 p-4 text-sm text-amber-800">
            Configure AUTH_GOOGLE_ID/SECRET or AUTH_RESEND_KEY in .env.local to
            enable sign-in.
          </p>
        )}
      </div>
    </div>
  );
}
