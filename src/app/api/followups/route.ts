import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { canAccessLead, isAdminOrOps } from "@/lib/permissions/rbac";
import { createFollowUpSchema } from "@/lib/validations/schemas";
import {
  badRequest,
  created,
  forbidden,
  handleApiError,
  notFound,
  ok,
  parsePagination,
  unauthorized,
} from "@/lib/utils/api";
import { logActivity } from "@/lib/db/activity";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp);
    const status = sp.get("status")?.toUpperCase();
    const type = sp.get("type")?.toUpperCase();
    const brokerId = sp.get("brokerId")?.trim();
    const leadId = sp.get("leadId")?.trim();
    const overdueOnly = sp.get("overdue") === "true";

    const where: Prisma.FollowUpWhereInput = {};

    if (!isAdminOrOps(user.role)) {
      if (!user.brokerId) return ok([], { total: 0, page, limit, totalPages: 0 });
      where.brokerId = user.brokerId;
    } else if (brokerId && brokerId !== "all") {
      where.brokerId = brokerId;
    }

    if (leadId) where.leadId = leadId;
    if (status && status !== "ALL") where.status = status as Prisma.EnumFollowUpStatusFilter;
    if (type && type !== "ALL") where.type = type as Prisma.EnumFollowUpTypeFilter;
    if (overdueOnly) {
      where.status = "PENDING";
      where.scheduledAt = { lt: new Date() };
    }

    const [total, followUps] = await Promise.all([
      prisma.followUp.count({ where }),
      prisma.followUp.findMany({
        where,
        skip,
        take: limit,
        orderBy: { scheduledAt: "asc" },
        include: {
          lead: { select: { id: true, name: true, phone: true, city: true, status: true } },
          broker: {
            include: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      }),
    ]);

    return ok(followUps, {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const body = await req.json();
    const parsed = createFollowUpSchema.parse(body);

    const lead = await prisma.lead.findUnique({ where: { id: parsed.leadId } });
    if (!lead) return notFound("Lead not found");
    if (!canAccessLead(user, lead)) return forbidden();

    let targetBrokerId = parsed.brokerId;
    if (!isAdminOrOps(user.role)) {
      if (!user.brokerId) return forbidden("Broker profile required.");
      targetBrokerId = user.brokerId;
    } else if (!targetBrokerId) {
      targetBrokerId = lead.assignedBrokerId || undefined;
    }

    if (!targetBrokerId) {
      return badRequest("A broker must be assigned or selected for the follow-up.");
    }

    const scheduledAt = new Date(parsed.scheduledAt);
    if (isNaN(scheduledAt.getTime())) {
      return badRequest("Invalid scheduled date/time.");
    }

    const followUp = await prisma.$transaction(async (tx) => {
      const createdFollowUp = await tx.followUp.create({
        data: {
          leadId: parsed.leadId,
          brokerId: targetBrokerId!,
          scheduledAt,
          type: parsed.type,
          notes: parsed.notes || null,
          status: parsed.status,
        },
        include: {
          lead: { select: { id: true, name: true, phone: true } },
          broker: { include: { user: { select: { id: true, name: true, email: true } } } },
        },
      });

      await tx.lead.update({
        where: { id: parsed.leadId },
        data: { followUpDate: scheduledAt },
      });

      return createdFollowUp;
    });

    await logActivity({
      userId: user.id,
      action: "FOLLOWUP_SCHEDULED",
      entityType: "FollowUp",
      entityId: followUp.id,
      metadata: { leadId: parsed.leadId, type: parsed.type },
    });

    return created(followUp);
  } catch (err) {
    return handleApiError(err);
  }
}
