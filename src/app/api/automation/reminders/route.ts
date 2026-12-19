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
    const next24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const [overdue, upcoming] = await Promise.all([
      prisma.followUp.findMany({
        where: { status: "PENDING", scheduledAt: { lt: now } },
        include: {
          lead: { select: { id: true, name: true, phone: true } },
          broker: { include: { user: { select: { name: true, email: true } } } },
        },
      }),
      prisma.followUp.findMany({
        where: { status: "PENDING", scheduledAt: { gte: now, lte: next24Hours } },
        include: {
          lead: { select: { id: true, name: true, phone: true } },
          broker: { include: { user: { select: { name: true, email: true } } } },
        },
      }),
    ]);

    const payload = {
      overdueCount: overdue.length,
      upcomingCount: upcoming.length,
      overdue: overdue.map((f) => ({
        followUpId: f.id,
        leadName: f.lead.name,
        leadPhone: f.lead.phone,
        brokerName: f.broker.user.name,
        brokerEmail: f.broker.user.email,
        scheduledAt: f.scheduledAt.toISOString(),
        type: f.type,
      })),
      upcoming: upcoming.map((f) => ({
        followUpId: f.id,
        leadName: f.lead.name,
        leadPhone: f.lead.phone,
        brokerName: f.broker.user.name,
        brokerEmail: f.broker.user.email,
        scheduledAt: f.scheduledAt.toISOString(),
        type: f.type,
      })),
    };

    const webhookResult = await dispatchN8nWebhook("FOLLOWUP_REMINDER", payload);
    return ok({ summary: payload, webhookResult });
  } catch (err) {
    return handleApiError(err);
  }
}
