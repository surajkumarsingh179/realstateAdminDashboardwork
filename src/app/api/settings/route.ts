import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { canManageFirmSettings } from "@/lib/permissions/rbac";
import { updateFirmSettingsSchema, updateProfileSchema } from "@/lib/validations/schemas";
import { badRequest, forbidden, handleApiError, ok, unauthorized } from "@/lib/utils/api";
import { logActivity } from "@/lib/db/activity";
import { isCloudinaryConfigured } from "@/lib/storage/cloudinary";
import { isN8nConfigured } from "@/lib/notifications/n8n";

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) return unauthorized();

    const [user, firmSettings] = await Promise.all([
      prisma.user.findUnique({
        where: { id: sessionUser.id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          phone: true,
          isActive: true,
          createdAt: true,
        },
      }),
      prisma.firmSettings.findFirst(),
    ]);

    return ok({
      profile: user,
      firmSettings: firmSettings ?? {
        firmName: "BrokerFirm Realty Pvt Ltd",
        email: "contact@brokerfirm.com",
        phone: "",
        address: "",
        city: "Mumbai",
        reraNumber: "",
        website: "",
      },
      integrations: {
        cloudinaryConfigured: isCloudinaryConfigured(),
        n8nConfigured: isN8nConfigured(),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) return unauthorized();

    const body = await req.json();
    const section = body?.section;

    if (section === "profile") {
      const parsed = updateProfileSchema.parse(body.data);
      const updatedUser = await prisma.user.update({
        where: { id: sessionUser.id },
        data: {
          name: parsed.name,
          phone: parsed.phone || null,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          phone: true,
        },
      });

      await logActivity({
        userId: sessionUser.id,
        action: "PROFILE_UPDATED",
        entityType: "User",
        entityId: sessionUser.id,
      });

      return ok({ profile: updatedUser });
    }

    if (section === "firm") {
      if (!canManageFirmSettings(sessionUser.role)) {
        return forbidden("Only Super Admins can update firm settings.");
      }

      const parsed = updateFirmSettingsSchema.parse(body.data);
      const existing = await prisma.firmSettings.findFirst();

      const firmSettings = existing
        ? await prisma.firmSettings.update({
            where: { id: existing.id },
            data: {
              firmName: parsed.firmName,
              email: parsed.email,
              phone: parsed.phone,
              address: parsed.address,
              city: parsed.city,
              reraNumber: parsed.reraNumber,
              website: parsed.website || null,
            },
          })
        : await prisma.firmSettings.create({
            data: {
              firmName: parsed.firmName,
              email: parsed.email,
              phone: parsed.phone,
              address: parsed.address,
              city: parsed.city,
              reraNumber: parsed.reraNumber,
              website: parsed.website || null,
            },
          });

      await logActivity({
        userId: sessionUser.id,
        action: "FIRM_SETTINGS_UPDATED",
        entityType: "FirmSettings",
        entityId: firmSettings.id,
      });

      return ok({ firmSettings });
    }

    return badRequest("Invalid settings update section. Expected 'profile' or 'firm'.");
  } catch (err) {
    return handleApiError(err);
  }
}
