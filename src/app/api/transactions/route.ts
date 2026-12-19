import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { canManageTransactions, isAdminOrOps } from "@/lib/permissions/rbac";
import { createTransactionSchema } from "@/lib/validations/schemas";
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
import { dispatchN8nWebhook } from "@/lib/notifications/n8n";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp);

    const where: Prisma.TransactionWhereInput = {};
    if (!isAdminOrOps(user.role)) {
      if (!user.brokerId) return ok([], { total: 0, page, limit, totalPages: 0 });
      where.brokerId = user.brokerId;
    }

    const [total, transactions] = await Promise.all([
      prisma.transaction.count({ where }),
      prisma.transaction.findMany({
        where,
        skip,
        take: limit,
        orderBy: { transactionDate: "desc" },
        include: {
          lead: { select: { id: true, name: true, phone: true } },
          property: { select: { id: true, title: true, city: true, listingType: true } },
          broker: { include: { user: { select: { id: true, name: true } } } },
        },
      }),
    ]);

    return ok(transactions, {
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
    if (!canManageTransactions(user.role)) {
      return forbidden("Only Super Admins or Operations Managers can record transactions.");
    }

    const body = await req.json();
    const parsed = createTransactionSchema.parse(body);

    const [lead, property] = await Promise.all([
      prisma.lead.findUnique({ where: { id: parsed.leadId } }),
      prisma.property.findUnique({ where: { id: parsed.propertyId } }),
    ]);

    if (!lead) return notFound("Lead not found");
    if (!property) return notFound("Property not found");

    const brokerId = parsed.brokerId || lead.assignedBrokerId;
    if (!brokerId) return badRequest("A broker is required to record a transaction.");

    const transaction = await prisma.$transaction(async (tx) => {
      const createdTx = await tx.transaction.create({
        data: {
          leadId: parsed.leadId,
          propertyId: parsed.propertyId,
          brokerId,
          amount: parsed.amount,
          commission: parsed.commission,
          status: parsed.status,
          transactionDate: parsed.transactionDate ? new Date(parsed.transactionDate) : new Date(),
        },
        include: {
          lead: { select: { id: true, name: true } },
          property: { select: { id: true, title: true, listingType: true } },
          broker: { include: { user: { select: { id: true, name: true } } } },
        },
      });

      if (parsed.status === "COMPLETED") {
        await tx.lead.update({
          where: { id: parsed.leadId },
          data: { status: "CONVERTED" },
        });
        await tx.property.update({
          where: { id: parsed.propertyId },
          data: { status: property.listingType === "RENT" ? "RENTED" : "SOLD" },
        });
      }

      return createdTx;
    });

    await logActivity({
      userId: user.id,
      action: "TRANSACTION_RECORDED",
      entityType: "Transaction",
      entityId: transaction.id,
      metadata: { amount: parsed.amount, commission: parsed.commission, status: parsed.status },
    });

    if (parsed.status === "COMPLETED") {
      void dispatchN8nWebhook("LEAD_CONVERTED", {
        leadId: lead.id,
        leadName: lead.name,
        transactionId: transaction.id,
        amount: parsed.amount,
        brokerId,
      });
    }

    return created(transaction);
  } catch (err) {
    return handleApiError(err);
  }
}
