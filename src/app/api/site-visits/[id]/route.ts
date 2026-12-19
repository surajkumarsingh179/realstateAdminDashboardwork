import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { canAccessBrokerRecord, isAdminOrOps } from "@/lib/permissions/rbac";
import { updateSiteVisitSchema } from "@/lib/validations/schemas";
import { badRequest, forbidden, handleApiError, notFound, ok, unauthorized } from "@/lib/utils/api";
import { logActivity } from "@/lib/db/activity";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, context: RouteContext) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const { id } = await context.params;
    const existing = await prisma.siteVisit.findUnique({ where: { id } });
    if (!existing) return notFound("Site visit not found");
    if (!canAccessBrokerRecord(user, existing)) return forbidden();

    const body = await req.json();
    const parsed = updateSiteVisitSchema.parse(body);

    if (parsed.brokerId && parsed.brokerId !== existing.brokerId && !isAdminOrOps(user.role)) {
      return forbidden("Only Admins or Operations Managers can reassign site visits.");
    }

    let visitDate: Date | undefined;
    if (parsed.visitDate) {
      visitDate = new Date(parsed.visitDate);
      if (isNaN(visitDate.getTime())) return badRequest("Invalid visit date.");
    }

    const updated = await prisma.siteVisit.update({
      where: { id },
      data: {
        ...(visitDate ? { visitDate } : {}),
        ...(parsed.status !== undefined ? { status: parsed.status } : {}),
        ...(parsed.notes !== undefined ? { notes: parsed.notes } : {}),
        ...(parsed.propertyId !== undefined ? { propertyId: parsed.propertyId } : {}),
        ...(parsed.brokerId !== undefined ? { brokerId: parsed.brokerId } : {}),
      },
      include: {
        lead: { select: { id: true, name: true, phone: true } },
        property: { select: { id: true, title: true, city: true } },
        broker: { include: { user: { select: { id: true, name: true } } } },
      },
    });

    await logActivity({
      userId: user.id,
      action: "SITE_VISIT_UPDATED",
      entityType: "SiteVisit",
      entityId: id,
      metadata: { status: updated.status },
    });

    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
