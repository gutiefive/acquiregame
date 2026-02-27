"use server";

import { signIn } from "@/auth";

export async function demoSignIn() {
  await signIn("credentials", {
    email: "demo@local.dev",
    redirectTo: "/",
  });
}
