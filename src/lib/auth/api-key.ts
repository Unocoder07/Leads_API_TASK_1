import { timingSafeEqual } from "crypto";
import { unauthorized } from "@/lib/errors/api-error";

function safeEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);

  if (aBuf.length !== bBuf.length) {
    // Compare against itself to keep runtime roughly constant on length mismatch.
    timingSafeEqual(aBuf, aBuf);
    return false;
  }

  return timingSafeEqual(aBuf, bBuf);
}

export function requireApiKey(request: Request): void {
  const expected = process.env.API_KEY;

  if (!expected || expected.trim() === "") {
    throw unauthorized();
  }

  const provided = request.headers.get("x-api-key");

  if (!provided || provided.trim() === "") {
    throw unauthorized();
  }

  if (!safeEqual(provided, expected)) {
    throw unauthorized();
  }
}
