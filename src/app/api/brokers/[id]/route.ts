import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { canDeleteBroker, canManageBrokers, isAdminOrOps } from "@/lib/permissions/rbac";
import { updateBrokerSchema } from "@/lib/validations/schemas";
import { forbidden, handleApiError, notFound, ok, unauthorized } from "@/lib/utils/api";
import { logActivity } from "@/lib/db/activity";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const { id } = await context.params;
    if (!isAdminOrOps(user.role) && user.brokerId !== id) {
      return forbidden();
    }

    const broker = await prisma.broker.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
        },
        leads: {
          orderBy: { createdAt: "desc" },
          take: 20,
        },
        followUps: {
          orderBy: { scheduledAt: "desc" },
          take: 15,
          include: { lead: { select: { id: true, name: true } } },
        },
        siteVisits: {
          orderBy: { visitDate: "desc" },
          take: 15,
          include: {
            lead: { select: { id: true, name: true } },
            property: { select: { id: true, title: true } },
          },
        },
        transactions: {
          orderBy: { transactionDate: "desc" },
          include: { property: { select: { title: true } } },
        },
      },
    });

    if (!broker) return notFound("Broker not found");

    const activities = await prisma.activityLog.findMany({
      where: { userId: broker.userId },
      orderBy: { createdAt: "desc" },
      take: 25,
    });

    return ok({ ...broker, activities });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest, context: RouteContext) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const { id } = await context.params;
    const isSelf = user.brokerId === id;
    if (!canManageBrokers(user.role) && !isSelf) {
      return forbidden();
    }

    const existing = await prisma.broker.findUnique({
      where: { id },
      include: { user: true },
    });
    if (!existing) return notFound("Broker not found");

    const body = await req.json();
    const parsed = updateBrokerSchema.parse(body);

    if (parsed.isActive !== undefined && !canManageBrokers(user.role)) {
      return forbidden("Only Admins or Operations Managers can activate/deactivate brokers.");
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (parsed.name !== undefined || parsed.isActive !== undefined || parsed.phone !== undefined) {
        await tx.user.update({
          where: { id: existing.userId },
          data: {
            ...(parsed.name !== undefined ? { name: parsed.name } : {}),
            ...(parsed.phone !== undefined ? { phone: parsed.phone } : {}),
            ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
          },
        });
      }

      return tx.broker.update({
        where: { id },
        data: {
          ...(parsed.phone !== undefined ? { phone: parsed.phone } : {}),
          ...(parsed.specialization !== undefined ? { specialization: parsed.specialization } : {}),
          ...(parsed.experience !== undefined ? { experience: parsed.experience } : {}),
        },
        include: {
          user: {
            select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
          },
        },
      });
    });

    await logActivity({
      userId: user.id,
      action: parsed.isActive === false ? "BROKER_DEACTIVATED" : "BROKER_UPDATED",
      entityType: "Broker",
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
    if (!canDeleteBroker(user.role)) {
      return forbidden("Only Super Admins can deactivate or remove brokers.");
    }

    const { id } = await context.params;
    const existing = await prisma.broker.findUnique({ where: { id } });
    if (!existing) return notFound("Broker not found");

    // Soft-deactivate to preserve historical lead, follow-up, and transaction integrity
    await prisma.user.update({
      where: { id: existing.userId },
      data: { isActive: false },
    });

    await logActivity({
      userId: user.id,
      action: "BROKER_DEACTIVATED",
      entityType: "Broker",
      entityId: id,
    });

    return ok({ deactivated: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
