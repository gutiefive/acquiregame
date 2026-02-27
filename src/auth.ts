import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import { CredentialsSignin } from "next-auth";

const hasRealAuth =
  (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) ||
  process.env.AUTH_RESEND_KEY;

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  trustHost: true,
  providers: [
    ...(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
    ...(process.env.AUTH_RESEND_KEY
      ? [
          Resend({
            apiKey: process.env.AUTH_RESEND_KEY,
            from: process.env.AUTH_RESEND_FROM ?? "noreply@example.com",
          }),
        ]
      : []),
    ...(!hasRealAuth
      ? [
          Credentials({
            name: "Demo",
            credentials: {
              email: { label: "Email", type: "text", placeholder: "you@example.com" },
            },
            async authorize(credentials) {
              try {
                const email = (typeof credentials?.email === "string" ? credentials.email : null) ?? "demo@local.dev";
                let user = await prisma.user.findUnique({ where: { email } });
                if (!user) {
                  user = await prisma.user.create({
                    data: { email, name: email.split("@")[0] },
                  });
                }
                return { id: user.id, email: user.email, name: user.name, image: user.image };
              } catch (err) {
                console.error("[auth] Demo sign-in error:", err);
                throw new CredentialsSignin("Database error. Is Postgres running? Run: npx prisma migrate dev");
              }
            },
          }),
        ]
      : []),
  ],
  session: {
    strategy: hasRealAuth ? "database" : "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  pages: {
    signIn: "/",
  },
  callbacks: {
    session({ session, user, token }) {
      if (session.user) {
        session.user.id = hasRealAuth && user ? user.id : (token.sub ?? "");
      }
      return session;
    },
    jwt({ token, user }) {
      if (user) token.sub = user.id;
      return token;
    },
  },
});
