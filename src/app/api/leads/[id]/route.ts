import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { canAccessLead, canAssignLead, canDeleteLead } from "@/lib/permissions/rbac";
import { updateLeadSchema } from "@/lib/validations/schemas";
import {
  badRequest,
  forbidden,
  handleApiError,
  notFound,
  ok,
  unauthorized,
} from "@/lib/utils/api";
import { logActivity } from "@/lib/db/activity";
import { dispatchN8nWebhook } from "@/lib/notifications/n8n";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const { id } = await context.params;
    const lead = await prisma.lead.findUnique({
      where: { id },
      include: {
        assignedBroker: {
          include: { user: { select: { id: true, name: true, email: true } } },
        },
        followUps: {
          orderBy: { scheduledAt: "desc" },
          include: {
            broker: { include: { user: { select: { name: true } } } },
          },
        },
        siteVisits: {
          orderBy: { visitDate: "desc" },
          include: {
            property: { select: { id: true, title: true, city: true } },
            broker: { include: { user: { select: { name: true } } } },
          },
        },
        assignments: {
          orderBy: { assignedAt: "desc" },
          include: {
            broker: { include: { user: { select: { name: true } } } },
            assignedByUser: { select: { name: true } },
          },
        },
        transactions: {
          orderBy: { transactionDate: "desc" },
          include: {
            property: { select: { id: true, title: true } },
          },
        },
      },
    });

    if (!lead) return notFound("Lead not found");
    if (!canAccessLead(user, lead)) return forbidden();

    const activities = await prisma.activityLog.findMany({
      where: { entityType: "Lead", entityId: id },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { user: { select: { id: true, name: true, role: true } } },
    });

    return ok({ ...lead, activities });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest, context: RouteContext) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const { id } = await context.params;
    const existing = await prisma.lead.findUnique({ where: { id } });
    if (!existing) return notFound("Lead not found");
    if (!canAccessLead(user, existing)) return forbidden();

    const body = await req.json();
    const parsed = updateLeadSchema.parse(body);

    if (
      parsed.assignedBrokerId !== undefined &&
      parsed.assignedBrokerId !== existing.assignedBrokerId &&
      !canAssignLead(user.role)
    ) {
      return forbidden("Only Admins or Operations Managers can reassign leads.");
    }

    if (parsed.assignedBrokerId) {
      const broker = await prisma.broker.findUnique({
        where: { id: parsed.assignedBrokerId },
        include: { user: { select: { isActive: true } } },
      });
      if (!broker || !broker.user.isActive) {
        return badRequest("Selected broker is invalid or inactive.");
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const lead = await tx.lead.update({
        where: { id },
        data: {
          ...(parsed.name !== undefined ? { name: parsed.name } : {}),
          ...(parsed.email !== undefined ? { email: parsed.email || null } : {}),
          ...(parsed.phone !== undefined ? { phone: parsed.phone } : {}),
          ...(parsed.city !== undefined ? { city: parsed.city } : {}),
          ...(parsed.budget !== undefined ? { budget: parsed.budget } : {}),
          ...(parsed.propertyType !== undefined ? { propertyType: parsed.propertyType } : {}),
          ...(parsed.status !== undefined ? { status: parsed.status } : {}),
          ...(parsed.priority !== undefined ? { priority: parsed.priority } : {}),
          ...(parsed.source !== undefined ? { source: parsed.source || null } : {}),
          ...(parsed.assignedBrokerId !== undefined
            ? { assignedBrokerId: parsed.assignedBrokerId || null }
            : {}),
          ...(parsed.followUpDate !== undefined
            ? { followUpDate: parsed.followUpDate ? new Date(parsed.followUpDate) : null }
            : {}),
          ...(parsed.notes !== undefined ? { notes: parsed.notes || null } : {}),
        },
        include: {
          assignedBroker: {
            include: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      });

      if (
        parsed.assignedBrokerId &&
        parsed.assignedBrokerId !== existing.assignedBrokerId
      ) {
        await tx.leadAssignment.create({
          data: {
            leadId: id,
            brokerId: parsed.assignedBrokerId,
            assignedBy: user.id,
          },
        });
      }

      return lead;
    });

    await logActivity({
      userId: user.id,
      action: "LEAD_UPDATED",
      entityType: "Lead",
      entityId: id,
      metadata: { status: updated.status },
    });

    if (existing.status !== "CONVERTED" && updated.status === "CONVERTED") {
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

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();
    if (!canDeleteLead(user.role)) {
      return forbidden("Only Super Admins or Operations Managers can delete leads.");
    }

    const { id } = await context.params;
    const existing = await prisma.lead.findUnique({ where: { id } });
    if (!existing) return notFound("Lead not found");

    await prisma.lead.delete({ where: { id } });

    await logActivity({
      userId: user.id,
      action: "LEAD_DELETED",
      entityType: "Lead",
      entityId: id,
      metadata: { name: existing.name },
    });

    return ok({ deleted: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
