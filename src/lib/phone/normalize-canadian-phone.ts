import { parsePhoneNumberFromString } from "libphonenumber-js";
import { validationError } from "@/lib/errors/api-error";

/**
 * Parse and normalize a phone number as a Canadian number.
 * Accepts common formats; returns E.164 (e.g. +14162345678).
 */
export function normalizeCanadianPhone(raw: string): string {
  const trimmed = raw.trim();

  if (!trimmed) {
    throw validationError("Request validation failed.", [
      { field: "phone", message: "A Canadian phone number is required." },
    ]);
  }

  const parsed = parsePhoneNumberFromString(trimmed, "CA");

  if (!parsed || !parsed.isValid() || parsed.country !== "CA") {
    throw validationError("Request validation failed.", [
      {
        field: "phone",
        message:
          "A valid Canadian phone number is required. US and other numbers are not accepted.",
      },
    ]);
  }

  return parsed.format("E.164");
}
