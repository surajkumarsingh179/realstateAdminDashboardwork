import { prisma } from "@/lib/db/prisma";
import { Prisma } from "@prisma/client";

export interface LogActivityInput {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Prisma.InputJsonValue;
}

export async function logActivity(input: LogActivityInput): Promise<void> {
  try {
    await prisma.activityLog.create({
      data: {
        userId: input.userId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
      },
    });
  } catch (err) {
    // Activity logging should never crash the primary transaction if non-critical
    console.error("[ActivityLog] Failed to record activity:", err);
  }
}
