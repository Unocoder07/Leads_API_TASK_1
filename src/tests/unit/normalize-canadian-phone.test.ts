import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/errors/api-error";
import { normalizeCanadianPhone } from "@/lib/phone/normalize-canadian-phone";

describe("normalizeCanadianPhone", () => {
  it("accepts and normalizes common Canadian formats to the same E.164 value", () => {
    const formats = [
      "+1 (416) 234-5678",
      "416-234-5678",
      "416 234 5678",
      "4162345678",
      "1-416-234-5678",
    ];

    for (const format of formats) {
      expect(normalizeCanadianPhone(format)).toBe("+14162345678");
    }
  });

  it("accepts a valid ten-digit Canadian number with default country CA", () => {
    expect(normalizeCanadianPhone("6475551234")).toBe("+16475551234");
  });

  it("rejects incomplete numbers", () => {
    expect(() => normalizeCanadianPhone("416-234")).toThrow(ApiError);
  });

  it("rejects empty input", () => {
    expect(() => normalizeCanadianPhone("   ")).toThrow(ApiError);
  });

  it("rejects a non-Canadian (US) number", () => {
    // New York area code — valid NANP but not Canadian.
    expect(() => normalizeCanadianPhone("+1 (212) 555-1234")).toThrow(ApiError);
  });
});
