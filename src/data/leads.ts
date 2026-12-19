// Status color palette used by analytics charts.
// Mock lead records have been replaced by PostgreSQL persistence via Prisma.
export const STATUS_COLORS: Record<string, string> = {
  NEW: "#6366f1",
  CONTACTED: "#3b82f6",
  HOT: "#ef4444",
  WARM: "#f97316",
  COLD: "#64748b",
  CONVERTED: "#22c55e",
  LOST: "#9ca3af",
};
