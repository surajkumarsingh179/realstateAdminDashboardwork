import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { canManageProperties } from "@/lib/permissions/rbac";
import { createPropertySchema } from "@/lib/validations/schemas";
import {
  created,
  forbidden,
  handleApiError,
  ok,
  parsePagination,
  unauthorized,
} from "@/lib/utils/api";
import { logActivity } from "@/lib/db/activity";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp);

    const search = sp.get("search")?.trim();
    const propertyType = sp.get("propertyType")?.toUpperCase();
    const listingType = sp.get("listingType")?.toUpperCase();
    const status = sp.get("status")?.toUpperCase();
    const city = sp.get("city")?.trim();
    const minPrice = sp.get("minPrice");
    const maxPrice = sp.get("maxPrice");

    const where: Prisma.PropertyWhereInput = {};

    if (propertyType && propertyType !== "ALL") {
      where.propertyType = propertyType as Prisma.EnumPropertyTypeFilter;
    }
    if (listingType && listingType !== "ALL") {
      where.listingType = listingType as Prisma.EnumListingTypeFilter;
    }
    if (status && status !== "ALL") {
      where.status = status as Prisma.EnumPropertyStatusFilter;
    }
    if (city) {
      where.city = { contains: city, mode: "insensitive" };
    }
    if (minPrice || maxPrice) {
      where.price = {
        ...(minPrice ? { gte: Number(minPrice) } : {}),
        ...(maxPrice ? { lte: Number(maxPrice) } : {}),
      };
    }
    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { city: { contains: search, mode: "insensitive" } },
        { address: { contains: search, mode: "insensitive" } },
      ];
    }

    const [total, properties] = await Promise.all([
      prisma.property.count({ where }),
      prisma.property.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          _count: { select: { siteVisits: true, transactions: true } },
        },
      }),
    ]);

    return ok(properties, {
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
    if (!canManageProperties(user.role)) {
      return forbidden("Only Super Admins or Operations Managers can add properties.");
    }

    const body = await req.json();
    const parsed = createPropertySchema.parse(body);

    const property = await prisma.property.create({
      data: {
        title: parsed.title,
        description: parsed.description,
        propertyType: parsed.propertyType,
        listingType: parsed.listingType,
        price: parsed.price,
        city: parsed.city,
        address: parsed.address,
        bedrooms: parsed.bedrooms,
        bathrooms: parsed.bathrooms,
        area: parsed.area,
        images: parsed.images,
        status: parsed.status,
      },
    });

    await logActivity({
      userId: user.id,
      action: "PROPERTY_CREATED",
      entityType: "Property",
      entityId: property.id,
      metadata: { title: property.title, city: property.city },
    });

    return created(property);
  } catch (err) {
    return handleApiError(err);
  }
}
