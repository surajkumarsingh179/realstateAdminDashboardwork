import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { isAdminOrOps } from "@/lib/permissions/rbac";
import { dispatchN8nWebhook } from "@/lib/notifications/n8n";
import { forbidden, handleApiError, ok, unauthorized } from "@/lib/utils/api";

async function authorizeAutomation(req: NextRequest) {
  const cronSecret = process.env.AUTOMATION_CRON_SECRET;
  const headerSecret = req.headers.get("x-automation-secret");
  if (cronSecret && headerSecret && headerSecret === cronSecret) {
    return { authorized: true as const };
  }

  const user = await getSessionUser();
  if (!user) return { authorized: false as const, status: 401 as const };
  if (!isAdminOrOps(user.role)) return { authorized: false as const, status: 403 as const };
  return { authorized: true as const };
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await authorizeAutomation(req);
    if (!authResult.authorized) {
      return authResult.status === 401 ? unauthorized() : forbidden();
    }

    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const [newLeadsToday, convertedToday, pendingFollowUps, upcomingVisits, brokers] =
      await Promise.all([
        prisma.lead.count({ where: { createdAt: { gte: startOfDay } } }),
        prisma.lead.count({ where: { status: "CONVERTED", updatedAt: { gte: startOfDay } } }),
        prisma.followUp.count({ where: { status: "PENDING" } }),
        prisma.siteVisit.count({
          where: { status: "SCHEDULED", visitDate: { gte: now, lte: next24h } },
        }),
        prisma.broker.findMany({
          include: {
            user: { select: { name: true, email: true } },
            leads: { select: { status: true } },
          },
        }),
      ]);

    const payload = {
      date: startOfDay.toISOString().split("T")[0],
      newLeadsToday,
      convertedToday,
      pendingFollowUps,
      upcomingVisits,
      brokerPerformance: brokers.map((b) => ({
        name: b.user.name,
        email: b.user.email,
        totalLeads: b.leads.length,
        convertedLeads: b.leads.filter((l) => l.status === "CONVERTED").length,
      })),
    };

    const webhookResult = await dispatchN8nWebhook("DAILY_OPERATIONS_SUMMARY", payload);
    return ok({ summary: payload, webhookResult });
  } catch (err) {
    return handleApiError(err);
  }
}
