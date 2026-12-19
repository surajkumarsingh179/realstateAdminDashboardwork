import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "./auth.config";
import { prisma } from "@/lib/db/prisma";
import { verifyPassword } from "./password";
import { loginSchema } from "@/lib/validations/schemas";
import { checkRateLimit } from "@/lib/utils/rate-limit";
import { logActivity } from "@/lib/db/activity";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;

        const rate = checkRateLimit(`login:${email}`, 10, 60_000);
        if (!rate.allowed) {
          throw new Error("Too many login attempts. Please wait a minute.");
        }

        const user = await prisma.user.findUnique({
          where: { email },
          include: { broker: { select: { id: true } } },
        });

        if (!user || !user.isActive) return null;

        const valid = await verifyPassword(user.passwordHash, password);
        if (!valid) return null;

        await logActivity({
          userId: user.id,
          action: "USER_LOGIN",
          entityType: "User",
          entityId: user.id,
        });

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          brokerId: user.broker?.id ?? null,
        };
      },
    }),
  ],
});
