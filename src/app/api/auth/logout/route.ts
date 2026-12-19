import { signOut } from "@/lib/auth/auth";
import { getSessionUser } from "@/lib/auth/session";
import { logActivity } from "@/lib/db/activity";
import { handleApiError, ok } from "@/lib/utils/api";

export async function POST() {
  try {
    const user = await getSessionUser();
    if (user) {
      await logActivity({
        userId: user.id,
        action: "USER_LOGOUT",
        entityType: "User",
        entityId: user.id,
      });
    }
    try {
      await signOut({ redirect: false });
    } catch {
      // Client signOut() clears session cookie if route handler context skips redirect
    }
    return ok({ message: "Signed out successfully" });
  } catch (err) {
    return handleApiError(err);
  }
}
