import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { canAssignLead, isAdminOrOps } from "@/lib/permissions/rbac";
import { createLeadSchema } from "@/lib/validations/schemas";
import {
  badRequest,
  created,
  forbidden,
  handleApiError,
  ok,
  parsePagination,
  unauthorized,
} from "@/lib/utils/api";
import { logActivity } from "@/lib/db/activity";
import { dispatchN8nWebhook } from "@/lib/notifications/n8n";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp);

    const search = sp.get("search")?.trim();
    const status = sp.get("status")?.toUpperCase();
    const priority = sp.get("priority")?.toUpperCase();
    const brokerId = sp.get("brokerId")?.trim();
    const city = sp.get("city")?.trim();
    const sortBy = sp.get("sortBy") || "createdAt";
    const sortDir = sp.get("sortDir") === "asc" ? "asc" : "desc";

    const where: Prisma.LeadWhereInput = {};

    // Row-level security: brokers only see their assigned leads
    if (!isAdminOrOps(user.role)) {
      if (!user.brokerId) {
        return ok([], { total: 0, page, limit, totalPages: 0 });
      }
      where.assignedBrokerId = user.brokerId;
    } else if (brokerId && brokerId !== "all") {
      where.assignedBrokerId = brokerId === "unassigned" ? null : brokerId;
    }

    if (status && status !== "ALL") {
      where.status = status as Prisma.EnumLeadStatusFilter;
    }
    if (priority && priority !== "ALL") {
      where.priority = priority as Prisma.EnumLeadPriorityFilter;
    }
    if (city) {
      where.city = { contains: city, mode: "insensitive" };
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
        { city: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ];
    }

    const validSortKeys = new Set(["createdAt", "name", "budget", "followUpDate", "priority", "status"]);
    const safeSortKey = validSortKeys.has(sortBy) ? sortBy : "createdAt";

    const [total, leads] = await Promise.all([
      prisma.lead.count({ where }),
      prisma.lead.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [safeSortKey]: sortDir },
        include: {
          assignedBroker: {
            include: {
              user: { select: { id: true, name: true, email: true } },
            },
          },
        },
      }),
    ]);

    return ok(leads, {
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
    const parsed = createLeadSchema.parse(body);

    let assignedBrokerId = parsed.assignedBrokerId || null;
    if (!canAssignLead(user.role)) {
      if (assignedBrokerId && assignedBrokerId !== user.brokerId) {
        return forbidden("Brokers cannot assign leads to other brokers.");
      }
      assignedBrokerId = user.brokerId ?? null;
    }

    let assignedBrokerInfo: { id: string; user: { name: string; email: string } } | null = null;
    if (assignedBrokerId) {
      const broker = await prisma.broker.findUnique({
        where: { id: assignedBrokerId },
        include: { user: { select: { name: true, email: true, isActive: true } } },
      });
      if (!broker || !broker.user.isActive) {
        return badRequest("Selected broker does not exist or is inactive.");
      }
      assignedBrokerInfo = { id: broker.id, user: { name: broker.user.name, email: broker.user.email } };
    }

    const lead = await prisma.$transaction(async (tx) => {
      const createdLead = await tx.lead.create({
        data: {
          name: parsed.name,
          email: parsed.email || null,
          phone: parsed.phone,
          city: parsed.city,
          budget: parsed.budget,
          propertyType: parsed.propertyType,
          status: parsed.status,
          priority: parsed.priority,
          source: parsed.source || null,
          assignedBrokerId,
          followUpDate: parsed.followUpDate ? new Date(parsed.followUpDate) : null,
          notes: parsed.notes || null,
        },
        include: {
          assignedBroker: {
            include: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      });

      if (assignedBrokerId) {
        await tx.leadAssignment.create({
          data: {
            leadId: createdLead.id,
            brokerId: assignedBrokerId,
            assignedBy: user.id,
          },
        });
      }

      return createdLead;
    });

    await logActivity({
      userId: user.id,
      action: "LEAD_CREATED",
      entityType: "Lead",
      entityId: lead.id,
      metadata: { name: lead.name, status: lead.status },
    });

    if (assignedBrokerInfo) {
      await logActivity({
        userId: user.id,
        action: "LEAD_ASSIGNED",
        entityType: "Lead",
        entityId: lead.id,
        metadata: { brokerId: assignedBrokerInfo.id, brokerName: assignedBrokerInfo.user.name },
      });

      void dispatchN8nWebhook("LEAD_ASSIGNED", {
        leadId: lead.id,
        leadName: lead.name,
        leadPhone: lead.phone,
        city: lead.city,
        budget: lead.budget.toString(),
        brokerId: assignedBrokerInfo.id,
        brokerName: assignedBrokerInfo.user.name,
        brokerEmail: assignedBrokerInfo.user.email,
        assignedBy: user.name,
      });
    }

    return created(lead);
  } catch (err) {
    return handleApiError(err);
  }
}
