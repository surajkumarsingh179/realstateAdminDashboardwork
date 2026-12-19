import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { changePasswordSchema } from "@/lib/validations/schemas";
import { badRequest, handleApiError, ok, unauthorized } from "@/lib/utils/api";
import { logActivity } from "@/lib/db/activity";

export async function POST(req: NextRequest) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) return unauthorized();

    const body = await req.json();
    const parsed = changePasswordSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: { id: true, passwordHash: true },
    });
    if (!user) return unauthorized();

    const matches = await verifyPassword(user.passwordHash, parsed.currentPassword);
    if (!matches) {
      return badRequest("Current password is incorrect.");
    }

    const newHash = await hashPassword(parsed.newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newHash },
    });

    await logActivity({
      userId: user.id,
      action: "PASSWORD_CHANGED",
      entityType: "User",
      entityId: user.id,
    });

    return ok({ message: "Password updated successfully." });
  } catch (err) {
    return handleApiError(err);
  }
}
