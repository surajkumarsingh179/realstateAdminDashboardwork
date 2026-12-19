export type AppRole = "SUPER_ADMIN" | "OPERATIONS_MANAGER" | "BROKER";

export interface AuthSessionUser {
  id: string;
  name: string;
  email: string;
  role: AppRole;
  brokerId?: string | null;
}

export const ROLE_LABELS: Record<AppRole, string> = {
  SUPER_ADMIN: "Super Admin",
  OPERATIONS_MANAGER: "Operations Manager",
  BROKER: "Broker",
};

export function isAdminOrOps(role: AppRole): boolean {
  return role === "SUPER_ADMIN" || role === "OPERATIONS_MANAGER";
}

export function isSuperAdmin(role: AppRole): boolean {
  return role === "SUPER_ADMIN";
}

export function canManageBrokers(role: AppRole): boolean {
  return role === "SUPER_ADMIN" || role === "OPERATIONS_MANAGER";
}

export function canDeleteBroker(role: AppRole): boolean {
  return role === "SUPER_ADMIN";
}

export function canAssignLead(role: AppRole): boolean {
  return role === "SUPER_ADMIN" || role === "OPERATIONS_MANAGER";
}

export function canDeleteLead(role: AppRole): boolean {
  return role === "SUPER_ADMIN" || role === "OPERATIONS_MANAGER";
}

export function canManageProperties(role: AppRole): boolean {
  return role === "SUPER_ADMIN" || role === "OPERATIONS_MANAGER";
}

export function canManageFirmSettings(role: AppRole): boolean {
  return role === "SUPER_ADMIN";
}

export function canViewAllAnalytics(role: AppRole): boolean {
  return role === "SUPER_ADMIN" || role === "OPERATIONS_MANAGER";
}

export function canViewActivityLogs(role: AppRole): boolean {
  return role === "SUPER_ADMIN" || role === "OPERATIONS_MANAGER";
}

export function canManageTransactions(role: AppRole): boolean {
  return role === "SUPER_ADMIN" || role === "OPERATIONS_MANAGER";
}

/**
 * Row-level access guard for a lead record.
 * Brokers may only access leads assigned to their broker profile.
 */
export function canAccessLead(
  user: AuthSessionUser,
  lead: { assignedBrokerId: string | null }
): boolean {
  if (isAdminOrOps(user.role)) return true;
  if (!user.brokerId) return false;
  return lead.assignedBrokerId === user.brokerId;
}

/**
 * Row-level access guard for broker-scoped records (follow-ups, site visits).
 */
export function canAccessBrokerRecord(
  user: AuthSessionUser,
  record: { brokerId: string }
): boolean {
  if (isAdminOrOps(user.role)) return true;
  if (!user.brokerId) return false;
  return record.brokerId === user.brokerId;
}
