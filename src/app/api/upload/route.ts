import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { canManageProperties } from "@/lib/permissions/rbac";
import {
  isCloudinaryConfigured,
  uploadPropertyImage,
  validateImageFile,
} from "@/lib/storage/cloudinary";
import { badRequest, forbidden, handleApiError, ok, unauthorized } from "@/lib/utils/api";

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();
    if (!canManageProperties(user.role)) {
      return forbidden("Only Admins or Operations Managers can upload property images.");
    }

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in environment variables.",
        },
        { status: 503 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return badRequest("Image file is required.");
    }

    const validationError = validateImageFile(file);
    if (validationError) {
      return badRequest(validationError);
    }

    const result = await uploadPropertyImage(file);
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
