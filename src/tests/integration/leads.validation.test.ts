import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/errors/api-error";
import {
  createLeadSchema,
  listLeadsQuerySchema,
  parseOrThrow,
  patchLeadSchema,
  leadIdSchema,
} from "@/lib/validation/leads.schemas";

describe("createLeadSchema", () => {
  const valid = {
    name: "Rahul Sharma",
    phone: "+1 (416) 234-5678",
    source: "website",
  };

  it("accepts a valid create payload", () => {
    const result = parseOrThrow(createLeadSchema, {
      ...valid,
      email: "Rahul@Example.com",
      budget: 750000,
      looking_for: "  3-bedroom  ",
    });

    expect(result.email).toBe("rahul@example.com");
    expect(result.looking_for).toBe("3-bedroom");
    expect(result.budget).toBe(750000);
  });

  it("rejects missing required fields", () => {
    expect(() => parseOrThrow(createLeadSchema, {})).toThrow(ApiError);
  });

  it("rejects invalid email", () => {
    expect(() =>
      parseOrThrow(createLeadSchema, { ...valid, email: "not-an-email" }),
    ).toThrow(ApiError);
  });

  it("rejects invalid source", () => {
    expect(() =>
      parseOrThrow(createLeadSchema, { ...valid, source: "tiktok" }),
    ).toThrow(ApiError);
  });

  it("rejects negative budget", () => {
    expect(() =>
      parseOrThrow(createLeadSchema, { ...valid, budget: -1 }),
    ).toThrow(ApiError);
  });

  it("rejects client-supplied status / timestamps / unknown fields", () => {
    expect(() =>
      parseOrThrow(createLeadSchema, {
        ...valid,
        status: "qualified",
        created_at: "2026-01-01T00:00:00.000Z",
      }),
    ).toThrow(ApiError);
  });

  it("normalizes blank email and looking_for to null", () => {
    const result = parseOrThrow(createLeadSchema, {
      ...valid,
      email: "   ",
      looking_for: "",
    });
    expect(result.email).toBeNull();
    expect(result.looking_for).toBeNull();
  });
});

describe("listLeadsQuerySchema", () => {
  it("applies defaults", () => {
    const result = parseOrThrow(listLeadsQuerySchema, {});
    expect(result).toEqual({ page: 1, limit: 20 });
  });

  it("accepts combined filters and custom pagination", () => {
    const result = parseOrThrow(listLeadsQuerySchema, {
      status: "contacted",
      source: "referral",
      page: "2",
      limit: "10",
    });
    expect(result).toEqual({
      status: "contacted",
      source: "referral",
      page: 2,
      limit: 10,
    });
  });

  it("rejects invalid status/source/page/limit", () => {
    expect(() =>
      parseOrThrow(listLeadsQuerySchema, { status: "nope" }),
    ).toThrow(ApiError);
    expect(() =>
      parseOrThrow(listLeadsQuerySchema, { source: "nope" }),
    ).toThrow(ApiError);
    expect(() => parseOrThrow(listLeadsQuerySchema, { page: "0" })).toThrow(
      ApiError,
    );
    expect(() => parseOrThrow(listLeadsQuerySchema, { limit: "101" })).toThrow(
      ApiError,
    );
  });
});

describe("leadIdSchema", () => {
  it("accepts a valid UUID", () => {
    expect(
      parseOrThrow(leadIdSchema, "550e8400-e29b-41d4-a716-446655440000"),
    ).toBe("550e8400-e29b-41d4-a716-446655440000");
  });

  it("rejects a malformed UUID", () => {
    expect(() => parseOrThrow(leadIdSchema, "not-a-uuid")).toThrow(ApiError);
  });
});

describe("patchLeadSchema", () => {
  it("rejects an empty PATCH body", () => {
    expect(() => parseOrThrow(patchLeadSchema, {})).toThrow(ApiError);
  });

  it("rejects unknown status", () => {
    expect(() =>
      parseOrThrow(patchLeadSchema, { status: "reopened" }),
    ).toThrow(ApiError);
  });

  it("accepts status-only and note-only payloads", () => {
    expect(parseOrThrow(patchLeadSchema, { status: "contacted" })).toEqual({
      status: "contacted",
    });
    expect(
      parseOrThrow(patchLeadSchema, { note: "Called customer." }),
    ).toEqual({ note: "Called customer." });
  });

  it("rejects unsupported fields", () => {
    expect(() =>
      parseOrThrow(patchLeadSchema, { status: "contacted", name: "X" }),
    ).toThrow(ApiError);
  });
});
