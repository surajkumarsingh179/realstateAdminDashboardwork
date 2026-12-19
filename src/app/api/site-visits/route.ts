import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { canAccessLead, isAdminOrOps } from "@/lib/permissions/rbac";
import { createSiteVisitSchema } from "@/lib/validations/schemas";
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
    const brokerId = sp.get("brokerId")?.trim();
    const propertyId = sp.get("propertyId")?.trim();

    const where: Prisma.SiteVisitWhereInput = {};

    if (!isAdminOrOps(user.role)) {
      if (!user.brokerId) return ok([], { total: 0, page, limit, totalPages: 0 });
      where.brokerId = user.brokerId;
    } else if (brokerId && brokerId !== "all") {
      where.brokerId = brokerId;
    }

    if (propertyId) where.propertyId = propertyId;
    if (status && status !== "ALL") where.status = status as Prisma.EnumSiteVisitStatusFilter;

    const [total, visits] = await Promise.all([
      prisma.siteVisit.count({ where }),
      prisma.siteVisit.findMany({
        where,
        skip,
        take: limit,
        orderBy: { visitDate: "asc" },
        include: {
          lead: { select: { id: true, name: true, phone: true } },
          property: { select: { id: true, title: true, city: true, address: true } },
          broker: { include: { user: { select: { id: true, name: true, email: true } } } },
        },
      }),
    ]);

    return ok(visits, {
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
    const parsed = createSiteVisitSchema.parse(body);

    const [lead, property] = await Promise.all([
      prisma.lead.findUnique({ where: { id: parsed.leadId } }),
      prisma.property.findUnique({ where: { id: parsed.propertyId } }),
    ]);

    if (!lead) return notFound("Lead not found");
    if (!property) return notFound("Property not found");
    if (!canAccessLead(user, lead)) return forbidden();

    let targetBrokerId = parsed.brokerId;
    if (!isAdminOrOps(user.role)) {
      if (!user.brokerId) return forbidden("Broker profile required.");
      targetBrokerId = user.brokerId;
    } else if (!targetBrokerId) {
      targetBrokerId = lead.assignedBrokerId || undefined;
    }

    if (!targetBrokerId) {
      return badRequest("A broker must be assigned or selected for the site visit.");
    }

    const visitDate = new Date(parsed.visitDate);
    if (isNaN(visitDate.getTime())) {
      return badRequest("Invalid visit date/time.");
    }

    const visit = await prisma.siteVisit.create({
      data: {
        leadId: parsed.leadId,
        propertyId: parsed.propertyId,
        brokerId: targetBrokerId,
        visitDate,
        status: parsed.status,
        notes: parsed.notes || null,
      },
      include: {
        lead: { select: { id: true, name: true, phone: true } },
        property: { select: { id: true, title: true, city: true } },
        broker: { include: { user: { select: { id: true, name: true } } } },
      },
    });

    await logActivity({
      userId: user.id,
      action: "SITE_VISIT_SCHEDULED",
      entityType: "SiteVisit",
      entityId: visit.id,
      metadata: { leadId: parsed.leadId, propertyId: parsed.propertyId },
    });

    return created(visit);
  } catch (err) {
    return handleApiError(err);
  }
}
