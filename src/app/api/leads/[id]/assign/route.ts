import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { canAssignLead } from "@/lib/permissions/rbac";
import { assignLeadSchema } from "@/lib/validations/schemas";
import { badRequest, forbidden, handleApiError, notFound, ok, unauthorized } from "@/lib/utils/api";
import { logActivity } from "@/lib/db/activity";
import { dispatchN8nWebhook } from "@/lib/notifications/n8n";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();
    if (!canAssignLead(user.role)) {
      return forbidden("Only Admins or Operations Managers can assign leads.");
    }

    const { id } = await context.params;
    const body = await req.json();
    const { brokerId } = assignLeadSchema.parse(body);

    const [existingLead, broker] = await Promise.all([
      prisma.lead.findUnique({ where: { id } }),
      prisma.broker.findUnique({
        where: { id: brokerId },
        include: { user: { select: { id: true, name: true, email: true, isActive: true } } },
      }),
    ]);

    if (!existingLead) return notFound("Lead not found");
    if (!broker || !broker.user.isActive) {
      return badRequest("Selected broker does not exist or is inactive.");
    }

    const updated = await prisma.$transaction(async (tx) => {
      const lead = await tx.lead.update({
        where: { id },
        data: { assignedBrokerId: brokerId },
        include: {
          assignedBroker: {
            include: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      });

      await tx.leadAssignment.create({
        data: {
          leadId: id,
          brokerId,
          assignedBy: user.id,
        },
      });

      return lead;
    });

    await logActivity({
      userId: user.id,
      action: "LEAD_ASSIGNED",
      entityType: "Lead",
      entityId: id,
      metadata: { brokerId, brokerName: broker.user.name },
    });

    void dispatchN8nWebhook("LEAD_ASSIGNED", {
      leadId: updated.id,
      leadName: updated.name,
      leadPhone: updated.phone,
      city: updated.city,
      budget: updated.budget.toString(),
      brokerId: broker.id,
      brokerName: broker.user.name,
      brokerEmail: broker.user.email,
      assignedBy: user.name,
    });

    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
