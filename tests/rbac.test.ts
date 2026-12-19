import { describe, it, expect } from "vitest";
import {
  canAccessBrokerRecord,
  canAccessLead,
  canAssignLead,
  canDeleteBroker,
  canDeleteLead,
  canManageBrokers,
  canManageFirmSettings,
  canManageProperties,
  isAdminOrOps,
} from "@/lib/permissions/rbac";

describe("RBAC Permissions", () => {
  const superAdmin = { id: "u1", name: "Admin", email: "a@b.com", role: "SUPER_ADMIN" as const };
  const opsManager = {
    id: "u2",
    name: "Ops",
    email: "o@b.com",
    role: "OPERATIONS_MANAGER" as const,
  };
  const brokerA = {
    id: "u3",
    name: "Broker A",
    email: "b1@b.com",
    role: "BROKER" as const,
    brokerId: "brk_a",
  };
  const brokerB = {
    id: "u4",
    name: "Broker B",
    email: "b2@b.com",
    role: "BROKER" as const,
    brokerId: "brk_b",
  };

  it("distinguishes admin/ops vs broker roles", () => {
    expect(isAdminOrOps("SUPER_ADMIN")).toBe(true);
    expect(isAdminOrOps("OPERATIONS_MANAGER")).toBe(true);
    expect(isAdminOrOps("BROKER")).toBe(false);
  });

  it("restricts firm settings and broker deletion to SUPER_ADMIN", () => {
    expect(canManageFirmSettings("SUPER_ADMIN")).toBe(true);
    expect(canManageFirmSettings("OPERATIONS_MANAGER")).toBe(false);
    expect(canManageFirmSettings("BROKER")).toBe(false);

    expect(canDeleteBroker("SUPER_ADMIN")).toBe(true);
    expect(canDeleteBroker("OPERATIONS_MANAGER")).toBe(false);
    expect(canDeleteBroker("BROKER")).toBe(false);
  });

  it("allows SUPER_ADMIN and OPERATIONS_MANAGER to manage leads, brokers, and properties", () => {
    for (const role of ["SUPER_ADMIN", "OPERATIONS_MANAGER"] as const) {
      expect(canManageBrokers(role)).toBe(true);
      expect(canAssignLead(role)).toBe(true);
      expect(canDeleteLead(role)).toBe(true);
      expect(canManageProperties(role)).toBe(true);
    }
    expect(canManageBrokers("BROKER")).toBe(false);
    expect(canAssignLead("BROKER")).toBe(false);
    expect(canDeleteLead("BROKER")).toBe(false);
    expect(canManageProperties("BROKER")).toBe(false);
  });

  it("enforces row-level lead isolation for brokers", () => {
    const leadOwnedByA = { assignedBrokerId: "brk_a" };
    const unassignedLead = { assignedBrokerId: null };

    expect(canAccessLead(superAdmin, leadOwnedByA)).toBe(true);
    expect(canAccessLead(opsManager, unassignedLead)).toBe(true);
    expect(canAccessLead(brokerA, leadOwnedByA)).toBe(true);
    expect(canAccessLead(brokerB, leadOwnedByA)).toBe(false);
    expect(canAccessLead(brokerA, unassignedLead)).toBe(false);
  });

  it("enforces row-level access for broker follow-ups and site visits", () => {
    const recordA = { brokerId: "brk_a" };
    expect(canAccessBrokerRecord(superAdmin, recordA)).toBe(true);
    expect(canAccessBrokerRecord(brokerA, recordA)).toBe(true);
    expect(canAccessBrokerRecord(brokerB, recordA)).toBe(false);
  });
});
