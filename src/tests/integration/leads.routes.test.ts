import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/errors/api-error";

const {
  createLeadMock,
  listLeadsMock,
  getLeadByIdMock,
  updateLeadMock,
} = vi.hoisted(() => ({
  createLeadMock: vi.fn(),
  listLeadsMock: vi.fn(),
  getLeadByIdMock: vi.fn(),
  updateLeadMock: vi.fn(),
}));

vi.mock("@/lib/services/leads.service", () => ({
  createLead: createLeadMock,
  listLeads: listLeadsMock,
  getLeadById: getLeadByIdMock,
  updateLead: updateLeadMock,
}));

import { GET as getLeads, POST as postLead } from "@/app/api/leads/route";
import {
  GET as getLead,
  PATCH as patchLead,
} from "@/app/api/leads/[id]/route";

const API_KEY = "test-route-api-key";

function authHeaders(extra?: HeadersInit) {
  return {
    "content-type": "application/json",
    "x-api-key": API_KEY,
    ...extra,
  };
}

describe("leads route handlers", () => {
  const original = process.env.API_KEY;

  beforeEach(() => {
    process.env.API_KEY = API_KEY;
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (original === undefined) {
      delete process.env.API_KEY;
    } else {
      process.env.API_KEY = original;
    }
  });

  it("POST /api/leads returns 401 without an API key", async () => {
    const request = new Request("http://localhost/api/leads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Rahul",
        phone: "4162345678",
        source: "website",
      }),
    });

    const response = await postLead(request);
    expect(response.status).toBe(401);
    expect(createLeadMock).not.toHaveBeenCalled();
  });

  it("POST /api/leads creates a lead on success", async () => {
    createLeadMock.mockResolvedValue({
      id: "550e8400-e29b-41d4-a716-446655440000",
      name: "Rahul Sharma",
      phone: "+14162345678",
      email: null,
      source: "website",
      budget: null,
      looking_for: null,
      status: "new",
      created_at: "2026-11-30T15:00:00.000Z",
      updated_at: "2026-11-30T15:00:00.000Z",
    });

    const request = new Request("http://localhost/api/leads", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        name: "Rahul Sharma",
        phone: "4162345678",
        source: "website",
      }),
    });

    const response = await postLead(request);
    const json = await response.json();

    expect(response.status).toBe(201);
    expect(json.success).toBe(true);
    expect(json.data.status).toBe("new");
  });

  it("POST /api/leads returns 400 for malformed JSON", async () => {
    const request = new Request("http://localhost/api/leads", {
      method: "POST",
      headers: authHeaders(),
      body: "{not-json",
    });

    const response = await postLead(request);
    expect(response.status).toBe(400);
  });

  it("GET /api/leads returns paginated results", async () => {
    listLeadsMock.mockResolvedValue({
      data: [],
      pagination: { page: 1, limit: 20, total: 0, total_pages: 0 },
    });

    const request = new Request("http://localhost/api/leads", {
      headers: authHeaders(),
    });

    const response = await getLeads(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.pagination.limit).toBe(20);
  });

  it("GET /api/leads rejects limit above 100", async () => {
    const request = new Request("http://localhost/api/leads?limit=101", {
      headers: authHeaders(),
    });

    const response = await getLeads(request);
    expect(response.status).toBe(400);
  });

  it("GET /api/leads/:id returns 400 for malformed UUID", async () => {
    const request = new Request("http://localhost/api/leads/not-a-uuid", {
      headers: authHeaders(),
    });

    const response = await getLead(request, {
      params: Promise.resolve({ id: "not-a-uuid" }),
    });

    expect(response.status).toBe(400);
  });

  it("GET /api/leads/:id returns 404 when missing", async () => {
    getLeadByIdMock.mockRejectedValue(
      new ApiError(404, "LEAD_NOT_FOUND", "Lead not found."),
    );

    const id = "550e8400-e29b-41d4-a716-446655440099";
    const response = await getLead(
      new Request(`http://localhost/api/leads/${id}`, {
        headers: authHeaders(),
      }),
      { params: Promise.resolve({ id }) },
    );

    expect(response.status).toBe(404);
  });

  it("PATCH /api/leads/:id returns 409 for invalid transition from service", async () => {
    updateLeadMock.mockRejectedValue(
      new ApiError(
        409,
        "INVALID_STATUS_TRANSITION",
        "The lead cannot move from closed_won to contacted.",
      ),
    );

    const id = "550e8400-e29b-41d4-a716-446655440000";
    const response = await patchLead(
      new Request(`http://localhost/api/leads/${id}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ status: "contacted" }),
      }),
      { params: Promise.resolve({ id }) },
    );

    expect(response.status).toBe(409);
  });

  it("PATCH /api/leads/:id rejects empty body", async () => {
    const id = "550e8400-e29b-41d4-a716-446655440000";
    const response = await patchLead(
      new Request(`http://localhost/api/leads/${id}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ id }) },
    );

    expect(response.status).toBe(400);
    expect(updateLeadMock).not.toHaveBeenCalled();
  });
});
