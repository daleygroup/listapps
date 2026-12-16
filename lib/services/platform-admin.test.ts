import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { makeReturnToken, readReturnToken } = await import("./platform-admin");

describe("staff return token", () => {
  const staffId = "11111111-1111-4111-8111-111111111111";
  beforeEach(() => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-signing-key";
  });
  afterEach(() => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  it("round-trips the staff id", () => {
    const now = 1_000_000;
    expect(readReturnToken(makeReturnToken(staffId, now), now + 1000)).toBe(
      staffId,
    );
  });

  it("rejects a token after it expires", () => {
    const now = 1_000_000;
    const token = makeReturnToken(staffId, now);
    expect(readReturnToken(token, now + 9 * 3600_000)).toBeNull();
  });

  it("rejects a token with a swapped staff id", () => {
    const now = 1_000_000;
    const [, expires, sig] = makeReturnToken(staffId, now).split(".");
    const forged = `22222222-2222-4222-8222-222222222222.${expires}.${sig}`;
    expect(readReturnToken(forged, now)).toBeNull();
  });

  it("rejects missing and malformed tokens", () => {
    expect(readReturnToken(undefined)).toBeNull();
    expect(readReturnToken("nope")).toBeNull();
  });

  it("rejects a token signed with another key", () => {
    const now = 1_000_000;
    const token = makeReturnToken(staffId, now);
    process.env.SUPABASE_SERVICE_ROLE_KEY = "a-different-key";
    expect(readReturnToken(token, now)).toBeNull();
  });
});
