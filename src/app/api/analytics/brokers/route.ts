import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { isAdminOrOps } from "@/lib/permissions/rbac";
import { handleApiError, ok, unauthorized } from "@/lib/utils/api";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const adminView = isAdminOrOps(user.role);
    const where = !adminView ? { id: user.brokerId || "__none__" } : {};

    const brokers = await prisma.broker.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true, isActive: true } },
        leads: { select: { status: true } },
        siteVisits: { select: { status: true } },
        followUps: { select: { status: true } },
        transactions: {
          where: { status: "COMPLETED" },
          select: { amount: true, commission: true },
        },
      },
    });

    const leaderboard = brokers
      .map((b) => {
        const totalLeads = b.leads.length;
        const convertedLeads = b.leads.filter((l) => l.status === "CONVERTED").length;
        const hotLeads = b.leads.filter((l) => l.status === "HOT").length;
        const completedVisits = b.siteVisits.filter((v) => v.status === "COMPLETED").length;
        const revenue = b.transactions.reduce((acc, t) => acc + Number(t.amount), 0);
        const commission = b.transactions.reduce((acc, t) => acc + Number(t.commission), 0);

        return {
          brokerId: b.id,
          name: b.user.name,
          email: b.user.email,
          isActive: b.user.isActive,
          specialization: b.specialization,
          totalLeads,
          hotLeads,
          convertedLeads,
          conversionRate: totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 100) : 0,
          completedVisits,
          revenue,
          commission,
        };
      })
      .sort((a, b) => b.revenue - a.revenue || b.convertedLeads - a.convertedLeads);

    return ok(leaderboard);
  } catch (err) {
    return handleApiError(err);
  }
}
