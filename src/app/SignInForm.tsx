"use client";

import { useTransition } from "react";

export function SignInForm({ signInAction }: { signInAction: () => Promise<void> }) {
  const [isPending, startTransition] = useTransition();

  const handleDemoSignIn = () => {
    startTransition(() => {
      signInAction();
    });
  };

  return (
    <button
      type="button"
      onClick={handleDemoSignIn}
      disabled={isPending}
      className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-600 px-6 py-3 font-medium text-white transition hover:bg-amber-700 disabled:opacity-70 disabled:cursor-not-allowed"
    >
      {isPending ? (
        <>
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
          Signing in...
        </>
      ) : (
        "Demo sign in (no config needed)"
      )}
    </button>
  );
}
