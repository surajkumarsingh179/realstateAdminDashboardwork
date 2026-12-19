import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockGetSessionUser, mockPrisma } = vi.hoisted(() => {
  const prismaObj = {
    user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    broker: { findUnique: vi.fn(), create: vi.fn(), findMany: vi.fn(), count: vi.fn() },
    lead: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
    leadAssignment: { create: vi.fn() },
    property: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), count: vi.fn() },
    followUp: { findMany: vi.fn(), create: vi.fn(), count: vi.fn() },
    activityLog: { create: vi.fn(), findMany: vi.fn() },
    firmSettings: { findFirst: vi.fn(), update: vi.fn(), create: vi.fn() },
    $transaction: vi.fn(async (cb: (tx: typeof prismaObj) => Promise<unknown>) => cb(prismaObj)),
  };
  return {
    mockGetSessionUser: vi.fn(),
    mockPrisma: prismaObj,
  };
});

vi.mock("@/lib/auth/session", () => ({
  getSessionUser: () => mockGetSessionUser(),
}));

vi.mock("@/lib/db/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/auth/password", () => ({
  hashPassword: vi.fn(async (p: string) => `argon2:${p}`),
  verifyPassword: vi.fn(async (h: string, p: string) => h === `argon2:${p}`),
}));
vi.mock("@/lib/notifications/n8n", () => ({
  dispatchN8nWebhook: vi.fn(async () => ({ dispatched: false, configured: false })),
  isN8nConfigured: vi.fn(() => false),
}));
vi.mock("@/lib/db/activity", () => ({
  logActivity: vi.fn(async () => {}),
}));

import { GET as getLeads, POST as postLead } from "@/app/api/leads/route";
import { GET as getLeadById, DELETE as deleteLead } from "@/app/api/leads/[id]/route";
import { PATCH as assignLead } from "@/app/api/leads/[id]/assign/route";
import { POST as postRegister } from "@/app/api/auth/register/route";
import { POST as postProperty } from "@/app/api/properties/route";
import { POST as postFollowUp } from "@/app/api/followups/route";
import { PUT as putSettings } from "@/app/api/settings/route";
import { resetRateLimitStore } from "@/lib/utils/rate-limit";

function makeReq(url: string, method = "GET", body?: unknown) {
  return new NextRequest(new URL(url, "http://localhost:3000"), {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe("API Route Integration & Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitStore();
  });

  it("rejects unauthenticated access to protected endpoints with 401", async () => {
    mockGetSessionUser.mockResolvedValue(null);
    const res = await getLeads(makeReq("/api/leads"));
    expect(res.status).toBe(401);
  });

  it("prevents privilege escalation on /api/auth/register and blocks duplicate emails", async () => {
    mockGetSessionUser.mockResolvedValue(null);

    // Attempting to self-register as SUPER_ADMIN must return 403
    const escRes = await postRegister(
      makeReq("/api/auth/register", "POST", {
        name: "Attacker",
        email: "evil@firm.com",
        password: "Password123",
        role: "SUPER_ADMIN",
      })
    );
    expect(escRes.status).toBe(403);

    // Duplicate email must return 409
    mockPrisma.user.findUnique.mockResolvedValue({ id: "existing_user" });
    const dupRes = await postRegister(
      makeReq("/api/auth/register", "POST", {
        name: "Broker",
        email: "dup@firm.com",
        password: "Password123",
        role: "BROKER",
      })
    );
    expect(dupRes.status).toBe(409);

    // Valid broker registration creates user + broker with hashed password
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockResolvedValue({
      id: "u_new",
      name: "Priya",
      email: "priya@firm.com",
      role: "BROKER",
      phone: null,
      isActive: true,
      createdAt: new Date(),
    });
    const okRes = await postRegister(
      makeReq("/api/auth/register", "POST", {
        name: "Priya",
        email: "priya@firm.com",
        password: "Password123",
        role: "BROKER",
      })
    );
    expect(okRes.status).toBe(201);
    expect(mockPrisma.broker.create).toHaveBeenCalledTimes(1);
  });

  it("blocks brokers from accessing another broker's lead or deleting/assigning leads", async () => {
    mockGetSessionUser.mockResolvedValue({
      id: "u_b1",
      name: "Broker 1",
      email: "b1@firm.com",
      role: "BROKER",
      brokerId: "brk_1",
    });

    mockPrisma.lead.findUnique.mockResolvedValue({
      id: "lead_99",
      assignedBrokerId: "brk_2",
    });

    const getRes = await getLeadById(makeReq("/api/leads/lead_99"), {
      params: Promise.resolve({ id: "lead_99" }),
    });
    expect(getRes.status).toBe(403);

    const delRes = await deleteLead(makeReq("/api/leads/lead_99", "DELETE"), {
      params: Promise.resolve({ id: "lead_99" }),
    });
    expect(delRes.status).toBe(403);

    const assignRes = await assignLead(
      makeReq("/api/leads/lead_99/assign", "PATCH", { brokerId: "brk_1" }),
      { params: Promise.resolve({ id: "lead_99" }) }
    );
    expect(assignRes.status).toBe(403);
  });

  it("allows Super Admin to create & assign a lead and returns 201", async () => {
    mockGetSessionUser.mockResolvedValue({
      id: "u_admin",
      name: "Admin",
      email: "admin@firm.com",
      role: "SUPER_ADMIN",
    });

    mockPrisma.broker.findUnique.mockResolvedValue({
      id: "brk_1",
      user: { name: "Priya", email: "priya@firm.com", isActive: true },
    });
    mockPrisma.lead.create.mockResolvedValue({
      id: "lead_1",
      name: "Arjun Mehta",
      phone: "+91 98765 43210",
      city: "Mumbai",
      budget: 8500000,
      status: "NEW",
      assignedBrokerId: "brk_1",
      assignedBroker: { id: "brk_1", user: { id: "u_b1", name: "Priya", email: "priya@firm.com" } },
    });

    const res = await postLead(
      makeReq("/api/leads", "POST", {
        name: "Arjun Mehta",
        phone: "+91 98765 43210",
        city: "Mumbai",
        budget: 8500000,
        assignedBrokerId: "brk_1",
      })
    );
    expect(res.status).toBe(201);
    expect(mockPrisma.leadAssignment.create).toHaveBeenCalledTimes(1);
  });

  it("validates property creation permissions and input", async () => {
    mockGetSessionUser.mockResolvedValue({
      id: "u_b1",
      name: "Broker",
      email: "b1@firm.com",
      role: "BROKER",
      brokerId: "brk_1",
    });
    const forbiddenRes = await postProperty(makeReq("/api/properties", "POST", {}));
    expect(forbiddenRes.status).toBe(403);

    mockGetSessionUser.mockResolvedValue({
      id: "u_ops",
      name: "Ops",
      email: "ops@firm.com",
      role: "OPERATIONS_MANAGER",
    });
    const badInput = await postProperty(
      makeReq("/api/properties", "POST", { title: "X" })
    );
    expect(badInput.status).toBe(400);

    mockPrisma.property.create.mockResolvedValue({
      id: "prop_1",
      title: "Bandra Penthouse",
      city: "Mumbai",
    });
    const okProp = await postProperty(
      makeReq("/api/properties", "POST", {
        title: "Bandra Penthouse",
        description: "Sea-facing luxury residence in Bandra West",
        propertyType: "PENTHOUSE",
        listingType: "SALE",
        price: 25000000,
        city: "Mumbai",
        address: "Pali Hill",
        area: 3200,
      })
    );
    expect(okProp.status).toBe(201);
  });

  it("allows broker to schedule follow-up only on their own lead", async () => {
    mockGetSessionUser.mockResolvedValue({
      id: "u_b1",
      name: "Broker 1",
      email: "b1@firm.com",
      role: "BROKER",
      brokerId: "brk_1",
    });

    mockPrisma.lead.findUnique.mockResolvedValue({
      id: "lead_1",
      assignedBrokerId: "brk_1",
    });
    mockPrisma.followUp.create.mockResolvedValue({
      id: "fu_1",
      leadId: "lead_1",
      brokerId: "brk_1",
      type: "CALL",
      status: "PENDING",
    });

    const res = await postFollowUp(
      makeReq("/api/followups", "POST", {
        leadId: "lead_1",
        scheduledAt: "2026-12-12T11:00:00.000Z",
        type: "CALL",
      })
    );
    expect(res.status).toBe(201);
  });

  it("restricts firm settings updates to SUPER_ADMIN", async () => {
    mockGetSessionUser.mockResolvedValue({
      id: "u_ops",
      name: "Ops",
      email: "ops@firm.com",
      role: "OPERATIONS_MANAGER",
    });
    const res = await putSettings(
      makeReq("/api/settings", "PUT", {
        section: "firm",
        data: {
          firmName: "Test",
          email: "test@firm.com",
          phone: "1234567",
          address: "Mumbai",
          city: "Mumbai",
          reraNumber: "RERA123",
        },
      })
    );
    expect(res.status).toBe(403);
  });
});
