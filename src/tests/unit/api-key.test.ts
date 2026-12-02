import { afterEach, describe, expect, it } from "vitest";
import { requireApiKey } from "@/lib/auth/api-key";
import { ApiError } from "@/lib/errors/api-error";

function requestWithKey(key?: string | null) {
  const headers = new Headers();
  if (key !== undefined && key !== null) {
    headers.set("x-api-key", key);
  }
  return new Request("http://localhost/api/leads", { headers });
}

describe("requireApiKey", () => {
  const original = process.env.API_KEY;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.API_KEY;
    } else {
      process.env.API_KEY = original;
    }
  });

  it("rejects missing x-api-key", () => {
    process.env.API_KEY = "test-secret-key";
    expect(() => requireApiKey(requestWithKey())).toThrow(ApiError);
  });

  it("rejects empty x-api-key", () => {
    process.env.API_KEY = "test-secret-key";
    expect(() => requireApiKey(requestWithKey(""))).toThrow(ApiError);
  });

  it("rejects incorrect x-api-key", () => {
    process.env.API_KEY = "test-secret-key";
    expect(() => requireApiKey(requestWithKey("wrong"))).toThrow(ApiError);
  });

  it("allows the correct key", () => {
    process.env.API_KEY = "test-secret-key";
    expect(() => requireApiKey(requestWithKey("test-secret-key"))).not.toThrow();
  });

  it("fails closed when API_KEY is not configured", () => {
    delete process.env.API_KEY;
    expect(() => requireApiKey(requestWithKey("anything"))).toThrow(ApiError);
  });
});
