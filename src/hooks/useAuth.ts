"use client";
import { useSession, signIn, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { SessionUser, UserRole } from "@/types";

export function useAuth() {
  const { data: session, status, update } = useSession();
  const router = useRouter();

  const rawUser = session?.user as
    | { id?: string; name?: string | null; email?: string | null; role?: UserRole; brokerId?: string | null }
    | undefined;

  const user: SessionUser | null =
    rawUser && rawUser.id && rawUser.email && rawUser.role
      ? {
          id: rawUser.id,
          name: rawUser.name || rawUser.email,
          email: rawUser.email,
          role: rawUser.role,
          brokerId: rawUser.brokerId ?? null,
        }
      : null;

  const login = async (email: string, password: string) => {
    const res = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    if (!res || res.error) {
      return { success: false, error: "Invalid email or password." };
    }

    await update();
    router.replace("/dashboard");
    router.refresh();
    return { success: true };
  };

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Proceed with client signout even if audit call fails
    }
    await signOut({ callbackUrl: "/login" });
  };

  return {
    user,
    loading: status === "loading",
    authenticated: status === "authenticated",
    login,
    logout,
    refreshSession: update,
  };
}
