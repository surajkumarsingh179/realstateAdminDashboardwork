import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { canAccessLead } from "@/lib/permissions/rbac";
import { updateLeadStatusSchema } from "@/lib/validations/schemas";
import { forbidden, handleApiError, notFound, ok, unauthorized } from "@/lib/utils/api";
import { logActivity } from "@/lib/db/activity";
import { dispatchN8nWebhook } from "@/lib/notifications/n8n";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const { id } = await context.params;
    const existing = await prisma.lead.findUnique({ where: { id } });
    if (!existing) return notFound("Lead not found");
    if (!canAccessLead(user, existing)) return forbidden();

    const body = await req.json();
    const { status } = updateLeadStatusSchema.parse(body);

    const updated = await prisma.lead.update({
      where: { id },
      data: { status },
      include: {
        assignedBroker: {
          include: { user: { select: { id: true, name: true, email: true } } },
        },
      },
    });

    await logActivity({
      userId: user.id,
      action: "LEAD_STATUS_UPDATED",
      entityType: "Lead",
      entityId: id,
      metadata: { from: existing.status, to: status },
    });

    if (existing.status !== "CONVERTED" && status === "CONVERTED") {
      await logActivity({
        userId: user.id,
        action: "LEAD_CONVERTED",
        entityType: "Lead",
        entityId: id,
        metadata: { brokerId: updated.assignedBrokerId },
      });
      void dispatchN8nWebhook("LEAD_CONVERTED", {
        leadId: updated.id,
        leadName: updated.name,
        budget: updated.budget.toString(),
        brokerId: updated.assignedBrokerId,
        brokerName: updated.assignedBroker?.user.name || null,
        updatedBy: user.name,
      });
    }

    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
