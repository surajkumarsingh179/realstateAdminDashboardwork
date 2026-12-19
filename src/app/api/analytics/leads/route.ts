import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { isAdminOrOps } from "@/lib/permissions/rbac";
import { handleApiError, ok, unauthorized } from "@/lib/utils/api";

const STATUS_COLORS: Record<string, string> = {
  NEW: "#6366f1",
  CONTACTED: "#3b82f6",
  HOT: "#ef4444",
  WARM: "#f97316",
  COLD: "#64748b",
  CONVERTED: "#22c55e",
  LOST: "#9ca3af",
};

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const adminView = isAdminOrOps(user.role);
    const where = !adminView ? { assignedBrokerId: user.brokerId || "__none__" } : {};

    const leads = await prisma.lead.findMany({
      where,
      select: {
        status: true,
        priority: true,
        source: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // Status distribution
    const statusMap: Record<string, number> = {};
    for (const l of leads) {
      statusMap[l.status] = (statusMap[l.status] || 0) + 1;
    }
    const statusDistribution = Object.entries(statusMap).map(([status, count]) => ({
      status,
      name: status.charAt(0) + status.slice(1).toLowerCase(),
      value: count,
      color: STATUS_COLORS[status] || "#94a3b8",
    }));

    // Weekly trend (last 7 days)
    const now = new Date();
    const weeklyTrend = [];
    for (let i = 6; i >= 0; i--) {
      const dayDate = new Date(now);
      dayDate.setDate(now.getDate() - i);
      const dayKey = dayDate.toISOString().split("T")[0];
      const dayLabel = dayDate.toLocaleDateString("en-IN", { weekday: "short" });

      let received = 0;
      let converted = 0;
      for (const l of leads) {
        if (l.createdAt.toISOString().split("T")[0] === dayKey) received++;
        if (l.status === "CONVERTED" && l.updatedAt.toISOString().split("T")[0] === dayKey) {
          converted++;
        }
      }
      weeklyTrend.push({ day: dayLabel, date: dayKey, leads: received, converted });
    }

    // Monthly trend (last 6 months)
    const monthlyTrend = [];
    for (let i = 5; i >= 0; i--) {
      const mDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = mDate.getFullYear();
      const month = mDate.getMonth();
      const label = mDate.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });

      let received = 0;
      let converted = 0;
      for (const l of leads) {
        if (l.createdAt.getFullYear() === year && l.createdAt.getMonth() === month) {
          received++;
        }
        if (
          l.status === "CONVERTED" &&
          l.updatedAt.getFullYear() === year &&
          l.updatedAt.getMonth() === month
        ) {
          converted++;
        }
      }
      monthlyTrend.push({ month: label, leads: received, converted });
    }

    return ok({
      weeklyTrend,
      monthlyTrend,
      statusDistribution,
      total: leads.length,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
