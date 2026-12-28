import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { readAdmin, readReset, signAdmin, signReset } from "@/lib/tokens";

describe("password reset pass", () => {
  const user = "11111111-2222-4333-8444-555555555555";
  it("names the account that opened a valid link", async () => {
    expect(await readReset(await signReset(user))).toBe(user);
  });
  it("can't be swapped with another kind of pass", async () => {
    expect(await readReset(await signAdmin(user))).toBeNull();
    expect(await readAdmin(await signReset(user))).toBeNull();
  });
  it("rejects a changed or forged pass", async () => {
    const pass = await signReset(user);
    expect(await readReset(pass.slice(0, -2) + (pass.endsWith("AA") ? "BB" : "AA"))).toBeNull();
    expect(await readReset("not-a-pass")).toBeNull();
    const wrongKey = await new SignJWT({ u: user }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("15m").sign(new TextEncoder().encode("someone-else-secret-someone-else-1"));
    expect(await readReset(wrongKey)).toBeNull();
  });
});
