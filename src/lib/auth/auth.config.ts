import type { NextAuthConfig } from "next-auth";
import type { AppRole } from "@/lib/permissions/rbac";

interface AugmentedUser {
  role?: AppRole;
  brokerId?: string | null;
}

export const authConfig: NextAuthConfig = {
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60, // 8 hours
  },
  callbacks: {
    jwt({ token, user, trigger, session }) {
      if (user) {
        const u = user as unknown as AugmentedUser;
        token.id = user.id;
        token.role = u.role ?? "BROKER";
        token.brokerId = u.brokerId ?? null;
      }
      if (trigger === "update" && session?.name) {
        token.name = session.name;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        const u = session.user as unknown as {
          id: string;
          role: AppRole;
          brokerId: string | null;
        };
        u.id = token.id as string;
        u.role = (token.role as AppRole) ?? "BROKER";
        u.brokerId = (token.brokerId as string | null | undefined) ?? null;
      }
      return session;
    },
  },
  providers: [],
  trustHost: true,
};
