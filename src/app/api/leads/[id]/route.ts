export const runtime = "nodejs";

import { requireApiKey } from "@/lib/auth/api-key";
import { validationError } from "@/lib/errors/api-error";
import { handleRouteError, jsonSuccess } from "@/lib/http/response";
import { getLeadById, updateLead } from "@/lib/services/leads.service";
import {
  leadIdSchema,
  parseOrThrow,
  patchLeadSchema,
} from "@/lib/validation/leads.schemas";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    requireApiKey(request);

    const { id: rawId } = await context.params;
    const id = parseOrThrow(leadIdSchema, rawId, "Invalid lead id.");
    const lead = await getLeadById(id);

    return jsonSuccess(lead);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    requireApiKey(request);

    const { id: rawId } = await context.params;
    const id = parseOrThrow(leadIdSchema, rawId, "Invalid lead id.");

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw validationError("Malformed JSON request body.");
    }

    const input = parseOrThrow(patchLeadSchema, body);
    const lead = await updateLead(id, input);

    return jsonSuccess(lead);
  } catch (error) {
    return handleRouteError(error);
  }
}
