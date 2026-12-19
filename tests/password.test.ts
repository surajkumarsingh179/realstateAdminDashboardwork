import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

describe("Argon2id Password Hashing", () => {
  it("hashes and verifies passwords securely without storing plain text", async () => {
    const plain = "BrokerCRM@2026";
    const hash = await hashPassword(plain);
    expect(hash).not.toContain(plain);
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(hash, plain)).toBe(true);
    expect(await verifyPassword(hash, "WrongPassword1")).toBe(false);
  });
});
