import { auth } from "./auth";
import type { AuthSessionUser } from "@/lib/permissions/rbac";

export async function getSessionUser(): Promise<AuthSessionUser | null> {
  const session = await auth();
  if (!session?.user) return null;

  const user = session.user as {
    id?: string;
    name?: string | null;
    email?: string | null;
    role?: AuthSessionUser["role"];
    brokerId?: string | null;
  };

  if (!user.id || !user.email || !user.role) return null;

  return {
    id: user.id,
    name: user.name || user.email,
    email: user.email,
    role: user.role,
    brokerId: user.brokerId ?? null,
  };
}
