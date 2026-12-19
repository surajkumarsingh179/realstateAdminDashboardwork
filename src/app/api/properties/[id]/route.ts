import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { canManageProperties } from "@/lib/permissions/rbac";
import { updatePropertySchema } from "@/lib/validations/schemas";
import { forbidden, handleApiError, notFound, ok, unauthorized } from "@/lib/utils/api";
import { logActivity } from "@/lib/db/activity";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const { id } = await context.params;
    const property = await prisma.property.findUnique({
      where: { id },
      include: {
        siteVisits: {
          orderBy: { visitDate: "desc" },
          take: 15,
          include: {
            lead: { select: { id: true, name: true } },
            broker: { include: { user: { select: { name: true } } } },
          },
        },
        transactions: {
          orderBy: { transactionDate: "desc" },
        },
      },
    });

    if (!property) return notFound("Property not found");
    return ok(property);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest, context: RouteContext) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();
    if (!canManageProperties(user.role)) {
      return forbidden("Only Super Admins or Operations Managers can update properties.");
    }

    const { id } = await context.params;
    const existing = await prisma.property.findUnique({ where: { id } });
    if (!existing) return notFound("Property not found");

    const body = await req.json();
    const parsed = updatePropertySchema.parse(body);

    const updated = await prisma.property.update({
      where: { id },
      data: parsed,
    });

    await logActivity({
      userId: user.id,
      action: "PROPERTY_UPDATED",
      entityType: "Property",
      entityId: id,
      metadata: { title: updated.title, status: updated.status },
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
    if (!canManageProperties(user.role)) {
      return forbidden("Only Super Admins or Operations Managers can delete properties.");
    }

    const { id } = await context.params;
    const existing = await prisma.property.findUnique({ where: { id } });
    if (!existing) return notFound("Property not found");

    await prisma.property.delete({ where: { id } });

    await logActivity({
      userId: user.id,
      action: "PROPERTY_DELETED",
      entityType: "Property",
      entityId: id,
      metadata: { title: existing.title },
    });

    return ok({ deleted: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
