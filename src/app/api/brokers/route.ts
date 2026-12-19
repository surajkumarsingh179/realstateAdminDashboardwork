import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { canManageBrokers, isAdminOrOps } from "@/lib/permissions/rbac";
import { hashPassword } from "@/lib/auth/password";
import { createBrokerSchema } from "@/lib/validations/schemas";
import {
  conflict,
  created,
  forbidden,
  handleApiError,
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
    const search = sp.get("search")?.trim();
    const activeOnly = sp.get("activeOnly") === "true";

    const where: Prisma.BrokerWhereInput = {};
    if (!isAdminOrOps(user.role)) {
      if (!user.brokerId) return ok([], { total: 0, page, limit, totalPages: 0 });
      where.id = user.brokerId;
    }

    if (activeOnly) {
      where.user = { isActive: true };
    }
    if (search) {
      where.OR = [
        { specialization: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
        { user: { name: { contains: search, mode: "insensitive" } } },
        { user: { email: { contains: search, mode: "insensitive" } } },
      ];
    }

    const [total, brokers] = await Promise.all([
      prisma.broker.count({ where }),
      prisma.broker.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              isActive: true,
              createdAt: true,
            },
          },
          _count: {
            select: {
              leads: true,
              followUps: true,
              siteVisits: true,
              transactions: true,
            },
          },
          leads: {
            select: { status: true },
          },
          transactions: {
            where: { status: "COMPLETED" },
            select: { amount: true, commission: true },
          },
        },
      }),
    ]);

    const enriched = brokers.map((b) => {
      const convertedLeads = b.leads.filter((l) => l.status === "CONVERTED").length;
      const totalLeads = b.leads.length;
      const totalRevenue = b.transactions.reduce((sum, t) => sum + Number(t.amount), 0);
      const totalCommission = b.transactions.reduce((sum, t) => sum + Number(t.commission), 0);
      return {
        id: b.id,
        userId: b.userId,
        phone: b.phone,
        specialization: b.specialization,
        experience: b.experience,
        createdAt: b.createdAt,
        user: b.user,
        counts: b._count,
        metrics: {
          totalLeads,
          convertedLeads,
          conversionRate: totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 100) : 0,
          totalRevenue,
          totalCommission,
        },
      };
    });

    return ok(enriched, {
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
    if (!canManageBrokers(user.role)) {
      return forbidden("Only Super Admins or Operations Managers can add brokers.");
    }

    const body = await req.json();
    const parsed = createBrokerSchema.parse(body);

    const existing = await prisma.user.findUnique({
      where: { email: parsed.email },
      select: { id: true },
    });
    if (existing) {
      return conflict("A user with this email already exists.");
    }

    const passwordHash = await hashPassword(parsed.password);

    const broker = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          name: parsed.name,
          email: parsed.email,
          passwordHash,
          role: parsed.role,
          phone: parsed.phone,
          isActive: true,
        },
      });

      return tx.broker.create({
        data: {
          userId: newUser.id,
          phone: parsed.phone,
          specialization: parsed.specialization,
          experience: parsed.experience,
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              isActive: true,
              createdAt: true,
            },
          },
        },
      });
    });

    await logActivity({
      userId: user.id,
      action: "BROKER_CREATED",
      entityType: "Broker",
      entityId: broker.id,
      metadata: { name: broker.user.name, email: broker.user.email },
    });

    return created(broker);
  } catch (err) {
    return handleApiError(err);
  }
}
