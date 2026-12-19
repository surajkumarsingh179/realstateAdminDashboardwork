import { NextResponse } from "next/server";
import { ZodError } from "zod";

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ApiErrorResponse {
  success: false;
  error: string;
  details?: Record<string, string[]>;
}

export function ok<T>(data: T, meta?: ApiSuccessResponse<T>["meta"]) {
  return NextResponse.json({ success: true, data, ...(meta ? { meta } : {}) }, { status: 200 });
}

export function created<T>(data: T) {
  return NextResponse.json({ success: true, data }, { status: 201 });
}

export function badRequest(error: string, details?: Record<string, string[]>) {
  return NextResponse.json({ success: false, error, ...(details ? { details } : {}) }, { status: 400 });
}

export function unauthorized(error = "Authentication required") {
  return NextResponse.json({ success: false, error }, { status: 401 });
}

export function forbidden(error = "You do not have permission to perform this action") {
  return NextResponse.json({ success: false, error }, { status: 403 });
}

export function notFound(error = "Record not found") {
  return NextResponse.json({ success: false, error }, { status: 404 });
}

export function conflict(error: string) {
  return NextResponse.json({ success: false, error }, { status: 409 });
}

export function tooManyRequests(error = "Too many requests. Please try again later.") {
  return NextResponse.json({ success: false, error }, { status: 429 });
}

export function handleApiError(err: unknown) {
  if (err instanceof ZodError) {
    const details: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const path = issue.path.join(".") || "root";
      details[path] = details[path] || [];
      details[path].push(issue.message);
    }
    return badRequest("Validation failed", details);
  }

  // Handle Prisma known errors safely without leaking internals
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code?: string }).code;
    if (code === "P2002") {
      return conflict("A record with this unique value already exists.");
    }
    if (code === "P2025") {
      return notFound("Requested record was not found.");
    }
    if (code === "P2003") {
      return badRequest("Invalid reference ID provided.");
    }
  }

  console.error("[API Error]", err);
  return NextResponse.json(
    { success: false, error: "An unexpected server error occurred." },
    { status: 500 }
  );
}

export function parsePagination(searchParams: URLSearchParams) {
  const page = Math.max(1, Number(searchParams.get("page") || 1) || 1);
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 20) || 20));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}
