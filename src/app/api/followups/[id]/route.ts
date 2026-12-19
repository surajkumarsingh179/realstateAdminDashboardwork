import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { canAccessBrokerRecord } from "@/lib/permissions/rbac";
import { updateFollowUpSchema } from "@/lib/validations/schemas";
import { badRequest, forbidden, handleApiError, notFound, ok, unauthorized } from "@/lib/utils/api";
import { logActivity } from "@/lib/db/activity";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, context: RouteContext) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const { id } = await context.params;
    const existing = await prisma.followUp.findUnique({ where: { id } });
    if (!existing) return notFound("Follow-up not found");
    if (!canAccessBrokerRecord(user, existing)) return forbidden();

    const body = await req.json();
    const parsed = updateFollowUpSchema.parse(body);

    let scheduledAt: Date | undefined;
    if (parsed.scheduledAt) {
      scheduledAt = new Date(parsed.scheduledAt);
      if (isNaN(scheduledAt.getTime())) return badRequest("Invalid scheduledAt date.");
    }

    const updated = await prisma.followUp.update({
      where: { id },
      data: {
        ...(scheduledAt ? { scheduledAt } : {}),
        ...(parsed.type !== undefined ? { type: parsed.type } : {}),
        ...(parsed.notes !== undefined ? { notes: parsed.notes } : {}),
        ...(parsed.status !== undefined ? { status: parsed.status } : {}),
        ...(parsed.status === "COMPLETED" && !existing.completedAt
          ? { completedAt: new Date() }
          : {}),
      },
      include: {
        lead: { select: { id: true, name: true, phone: true } },
        broker: { include: { user: { select: { id: true, name: true, email: true } } } },
      },
    });

    await logActivity({
      userId: user.id,
      action: parsed.status === "COMPLETED" ? "FOLLOWUP_COMPLETED" : "FOLLOWUP_UPDATED",
      entityType: "FollowUp",
      entityId: id,
    });

    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const { id } = await context.params;
    const existing = await prisma.followUp.findUnique({ where: { id } });
    if (!existing) return notFound("Follow-up not found");
    if (!canAccessBrokerRecord(user, existing)) return forbidden();

    await prisma.followUp.delete({ where: { id } });

    await logActivity({
      userId: user.id,
      action: "FOLLOWUP_DELETED",
      entityType: "FollowUp",
      entityId: id,
    });

    return ok({ deleted: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
