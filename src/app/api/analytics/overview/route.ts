import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { isAdminOrOps } from "@/lib/permissions/rbac";
import { handleApiError, ok, unauthorized } from "@/lib/utils/api";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const adminView = isAdminOrOps(user.role);
    const brokerFilter = !adminView ? user.brokerId || "__none__" : undefined;

    const leadWhere = brokerFilter ? { assignedBrokerId: brokerFilter } : {};
    const brokerRecordWhere = brokerFilter ? { brokerId: brokerFilter } : {};

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const [
      totalLeads,
      newLeads,
      hotLeads,
      convertedLeads,
      totalBrokers,
      activeProperties,
      totalSiteVisits,
      upcomingSiteVisitsCount,
      todaysFollowUpsCount,
      overdueFollowUpsCount,
      revenueAgg,
      recentLeads,
      upcomingFollowUps,
      upcomingSiteVisits,
      recentActivities,
    ] = await Promise.all([
      prisma.lead.count({ where: leadWhere }),
      prisma.lead.count({ where: { ...leadWhere, status: "NEW" } }),
      prisma.lead.count({ where: { ...leadWhere, status: "HOT" } }),
      prisma.lead.count({ where: { ...leadWhere, status: "CONVERTED" } }),
      adminView ? prisma.broker.count({ where: { user: { isActive: true } } }) : Promise.resolve(1),
      prisma.property.count({ where: { status: "AVAILABLE" } }),
      prisma.siteVisit.count({ where: brokerRecordWhere }),
      prisma.siteVisit.count({
        where: { ...brokerRecordWhere, status: "SCHEDULED", visitDate: { gte: startOfToday } },
      }),
      prisma.followUp.count({
        where: {
          ...brokerRecordWhere,
          status: "PENDING",
          scheduledAt: { gte: startOfToday, lte: endOfToday },
        },
      }),
      prisma.followUp.count({
        where: {
          ...brokerRecordWhere,
          status: "PENDING",
          scheduledAt: { lt: startOfToday },
        },
      }),
      prisma.transaction.aggregate({
        where: { ...brokerRecordWhere, status: "COMPLETED" },
        _sum: { amount: true, commission: true },
      }),
      prisma.lead.findMany({
        where: leadWhere,
        orderBy: { createdAt: "desc" },
        take: 6,
        include: {
          assignedBroker: {
            include: { user: { select: { name: true } } },
          },
        },
      }),
      prisma.followUp.findMany({
        where: { ...brokerRecordWhere, status: "PENDING" },
        orderBy: { scheduledAt: "asc" },
        take: 6,
        include: {
          lead: { select: { id: true, name: true, phone: true } },
          broker: { include: { user: { select: { name: true } } } },
        },
      }),
      prisma.siteVisit.findMany({
        where: { ...brokerRecordWhere, status: "SCHEDULED", visitDate: { gte: startOfToday } },
        orderBy: { visitDate: "asc" },
        take: 6,
        include: {
          lead: { select: { id: true, name: true } },
          property: { select: { id: true, title: true, city: true } },
          broker: { include: { user: { select: { name: true } } } },
        },
      }),
      prisma.activityLog.findMany({
        where: adminView ? {} : { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { user: { select: { id: true, name: true, role: true } } },
      }),
    ]);

    const conversionRate =
      totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 100) : 0;

    return ok({
      role: user.role,
      stats: {
        totalLeads,
        newLeads,
        hotLeads,
        convertedLeads,
        conversionRate,
        totalBrokers,
        activeProperties,
        totalSiteVisits,
        upcomingSiteVisitsCount,
        todaysFollowUpsCount,
        overdueFollowUpsCount,
        totalRevenue: Number(revenueAgg._sum.amount ?? 0),
        totalCommission: Number(revenueAgg._sum.commission ?? 0),
      },
      recentLeads,
      upcomingFollowUps,
      upcomingSiteVisits,
      recentActivities,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
