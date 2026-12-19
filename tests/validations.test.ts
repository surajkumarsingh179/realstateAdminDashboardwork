import { describe, it, expect } from "vitest";
import {
  createFollowUpSchema,
  createLeadSchema,
  createPropertySchema,
  registerSchema,
} from "@/lib/validations/schemas";

describe("Zod Validation Schemas", () => {
  it("enforces strong password rules on registration", () => {
    const weak = registerSchema.safeParse({
      name: "Test Broker",
      email: "test@firm.com",
      password: "weak",
    });
    expect(weak.success).toBe(false);

    const strong = registerSchema.safeParse({
      name: "Test Broker",
      email: "test@firm.com",
      password: "Password123",
    });
    expect(strong.success).toBe(true);
  });

  it("validates lead creation payload and rejects negative budget", () => {
    const badLead = createLeadSchema.safeParse({
      name: "Arjun",
      phone: "+91 98765 43210",
      city: "Mumbai",
      budget: -500,
    });
    expect(badLead.success).toBe(false);

    const goodLead = createLeadSchema.safeParse({
      name: "Arjun Mehta",
      phone: "+91 98765 43210",
      city: "Mumbai",
      budget: 8500000,
      propertyType: "APARTMENT",
      priority: "HIGH",
      status: "HOT",
    });
    expect(goodLead.success).toBe(true);
  });

  it("validates property payload and rejects invalid image URLs", () => {
    const badProp = createPropertySchema.safeParse({
      title: "Sea View",
      description: "Lovely apartment overlooking the sea.",
      propertyType: "APARTMENT",
      listingType: "SALE",
      price: 9000000,
      city: "Mumbai",
      address: "Bandra West",
      area: 1500,
      images: ["not-a-url"],
    });
    expect(badProp.success).toBe(false);

    const goodProp = createPropertySchema.safeParse({
      title: "Sea View 3BHK",
      description: "Lovely apartment overlooking the sea in Bandra West.",
      propertyType: "APARTMENT",
      listingType: "SALE",
      price: 9000000,
      city: "Mumbai",
      address: "Bandra West",
      area: 1500,
      images: ["https://res.cloudinary.com/demo/image/upload/sample.jpg"],
    });
    expect(goodProp.success).toBe(true);
  });

  it("validates follow-up payload", () => {
    const res = createFollowUpSchema.safeParse({
      leadId: "lead_1",
      scheduledAt: "2026-12-10T10:00:00.000Z",
      type: "CALL",
    });
    expect(res.success).toBe(true);
  });
});
