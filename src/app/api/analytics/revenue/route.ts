import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { isAdminOrOps } from "@/lib/permissions/rbac";
import { handleApiError, ok, unauthorized } from "@/lib/utils/api";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const adminView = isAdminOrOps(user.role);
    const where = !adminView ? { brokerId: user.brokerId || "__none__" } : {};

    const transactions = await prisma.transaction.findMany({
      where: { ...where, status: "COMPLETED" },
      orderBy: { transactionDate: "asc" },
      include: {
        lead: { select: { name: true } },
        property: { select: { title: true, listingType: true } },
        broker: { include: { user: { select: { name: true } } } },
      },
    });

    const now = new Date();
    const monthlyRevenue = [];
    for (let i = 5; i >= 0; i--) {
      const mDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = mDate.getFullYear();
      const month = mDate.getMonth();
      const label = mDate.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });

      let revenue = 0;
      let commission = 0;
      let deals = 0;

      for (const t of transactions) {
        if (t.transactionDate.getFullYear() === year && t.transactionDate.getMonth() === month) {
          revenue += Number(t.amount);
          commission += Number(t.commission);
          deals += 1;
        }
      }

      monthlyRevenue.push({ month: label, revenue, commission, deals });
    }

    const totalRevenue = transactions.reduce((s, t) => s + Number(t.amount), 0);
    const totalCommission = transactions.reduce((s, t) => s + Number(t.commission), 0);

    return ok({
      totalRevenue,
      totalCommission,
      totalDeals: transactions.length,
      monthlyRevenue,
      recentTransactions: transactions.slice(-10).reverse(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
