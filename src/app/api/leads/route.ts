export const runtime = "nodejs";

import { requireApiKey } from "@/lib/auth/api-key";
import { validationError } from "@/lib/errors/api-error";
import { handleRouteError, jsonSuccess } from "@/lib/http/response";
import { createLead, listLeads } from "@/lib/services/leads.service";
import {
  createLeadSchema,
  listLeadsQuerySchema,
  parseOrThrow,
} from "@/lib/validation/leads.schemas";

export async function POST(request: Request) {
  try {
    requireApiKey(request);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw validationError("Malformed JSON request body.");
    }

    const input = parseOrThrow(createLeadSchema, body);
    const lead = await createLead(input);

    return jsonSuccess(lead, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function GET(request: Request) {
  try {
    requireApiKey(request);

    const { searchParams } = new URL(request.url);
    const rawQuery: Record<string, string> = {};

    for (const key of ["status", "source", "page", "limit"] as const) {
      const value = searchParams.get(key);
      if (value !== null) {
        rawQuery[key] = value;
      }
    }

    // Reject unknown query parameters.
    for (const key of searchParams.keys()) {
      if (!["status", "source", "page", "limit"].includes(key)) {
        throw validationError("Request validation failed.", [
          {
            field: key,
            message: `Unrecognized query parameter: ${key}`,
          },
        ]);
      }
    }

    const query = parseOrThrow(listLeadsQuerySchema, rawQuery);
    const result = await listLeads(query);

    return jsonSuccess(result.data, 200, { pagination: result.pagination });
  } catch (error) {
    return handleRouteError(error);
  }
}
