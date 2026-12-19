import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { hashPassword } from "@/lib/auth/password";
import { registerSchema } from "@/lib/validations/schemas";
import { getSessionUser } from "@/lib/auth/session";
import {
  conflict,
  created,
  forbidden,
  handleApiError,
  tooManyRequests,
} from "@/lib/utils/api";
import { checkRateLimit } from "@/lib/utils/rate-limit";
import { logActivity } from "@/lib/db/activity";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rate = checkRateLimit(`register:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return tooManyRequests();
    }

    const body = await req.json();
    const parsed = registerSchema.parse(body);

    const sessionUser = await getSessionUser();

    // Prevent privilege escalation on public registration
    const assignedRole = parsed.role;
    if (assignedRole !== "BROKER") {
      if (!sessionUser || sessionUser.role !== "SUPER_ADMIN") {
        return forbidden("Only a Super Admin can register Admin or Operations Manager accounts.");
      }
    }

    const existing = await prisma.user.findUnique({
      where: { email: parsed.email },
      select: { id: true },
    });
    if (existing) {
      return conflict("An account with this email already exists.");
    }

    const passwordHash = await hashPassword(parsed.password);

    const user = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          name: parsed.name,
          email: parsed.email,
          passwordHash,
          role: assignedRole,
          phone: parsed.phone || null,
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          phone: true,
          isActive: true,
          createdAt: true,
        },
      });

      if (assignedRole === "BROKER") {
        await tx.broker.create({
          data: {
            userId: createdUser.id,
            phone: parsed.phone || "Not provided",
            specialization: parsed.specialization || "General Real Estate",
            experience: parsed.experience ?? 0,
          },
        });
      }

      return createdUser;
    });

    await logActivity({
      userId: sessionUser?.id ?? user.id,
      action: "USER_REGISTERED",
      entityType: "User",
      entityId: user.id,
      metadata: { role: user.role },
    });

    return created({ user });
  } catch (err) {
    return handleApiError(err);
  }
}
