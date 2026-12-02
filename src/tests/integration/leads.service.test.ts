import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/errors/api-error";

const {
  leadCreate,
  leadCount,
  leadFindMany,
  leadFindUnique,
  leadUpdate,
  leadUpdateMany,
  leadNoteCreate,
  transaction,
} = vi.hoisted(() => ({
  leadCreate: vi.fn(),
  leadCount: vi.fn(),
  leadFindMany: vi.fn(),
  leadFindUnique: vi.fn(),
  leadUpdate: vi.fn(),
  leadUpdateMany: vi.fn(),
  leadNoteCreate: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    lead: {
      create: leadCreate,
      count: leadCount,
      findMany: leadFindMany,
      findUnique: leadFindUnique,
      update: leadUpdate,
      updateMany: leadUpdateMany,
    },
    leadNote: {
      create: leadNoteCreate,
    },
    $transaction: transaction,
  },
}));

import {
  createLead,
  getLeadById,
  listLeads,
  updateLead,
} from "@/lib/services/leads.service";

const baseLead = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  name: "Rahul Sharma",
  phone: "+14162345678",
  email: "rahul@example.com",
  source: "website",
  budget: new Prisma.Decimal("750000.00"),
  lookingFor: "3-bedroom detached house in Brampton",
  status: "new",
  createdAt: new Date("2026-11-30T15:00:00.000Z"),
  updatedAt: new Date("2026-11-30T15:00:00.000Z"),
};

describe("leads.service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createLead", () => {
    it("creates a lead with status new and normalized phone", async () => {
      leadCreate.mockResolvedValue(baseLead);

      const result = await createLead({
        name: "Rahul Sharma",
        phone: "416-234-5678",
        email: "rahul@example.com",
        source: "website",
        budget: 750000,
        looking_for: "3-bedroom detached house in Brampton",
      });

      expect(leadCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            phone: "+14162345678",
            status: "new",
          }),
        }),
      );
      expect(result.status).toBe("new");
      expect(result.phone).toBe("+14162345678");
      expect(result.budget).toBe(750000);
    });

    it("maps unique phone conflicts to DUPLICATE_LEAD", async () => {
      leadCreate.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError("Unique constraint", {
          code: "P2002",
          clientVersion: "test",
          meta: { target: ["phone"] },
        }),
      );

      await expect(
        createLead({
          name: "Rahul Sharma",
          phone: "+1 (416) 234-5678",
          email: null,
          source: "website",
          budget: null,
          looking_for: null,
        }),
      ).rejects.toMatchObject({
        code: "DUPLICATE_LEAD",
        statusCode: 409,
      });
    });

    it("rejects non-Canadian phones before insert", async () => {
      await expect(
        createLead({
          name: "US Person",
          phone: "+1 (212) 555-1234",
          email: null,
          source: "website",
          budget: null,
          looking_for: null,
        }),
      ).rejects.toBeInstanceOf(ApiError);

      expect(leadCreate).not.toHaveBeenCalled();
    });
  });

  describe("listLeads", () => {
    it("paginates and filters in the database query", async () => {
      transaction.mockImplementation(async (ops: unknown[]) => {
        // When called with an array of promises from prisma methods.
        return Promise.all(ops as Promise<unknown>[]);
      });
      leadCount.mockResolvedValue(45);
      leadFindMany.mockResolvedValue([baseLead]);

      // $transaction with array form — our mock needs to match how service calls it.
      transaction.mockResolvedValue([45, [baseLead]]);

      const result = await listLeads({
        status: "new",
        source: "website",
        page: 2,
        limit: 10,
      });

      expect(result.pagination).toEqual({
        page: 2,
        limit: 10,
        total: 45,
        total_pages: 5,
      });
      expect(result.data).toHaveLength(1);
    });

    it("returns empty data and zero total_pages when total is zero", async () => {
      transaction.mockResolvedValue([0, []]);

      const result = await listLeads({ page: 1, limit: 20 });
      expect(result.data).toEqual([]);
      expect(result.pagination.total_pages).toBe(0);
    });

    it("returns empty data for a page beyond the last page", async () => {
      transaction.mockResolvedValue([2, []]);

      const result = await listLeads({ page: 5, limit: 20 });
      expect(result.data).toEqual([]);
      expect(result.pagination).toEqual({
        page: 5,
        limit: 20,
        total: 2,
        total_pages: 1,
      });
    });
  });

  describe("getLeadById", () => {
    it("returns lead with chronologically ordered notes", async () => {
      leadFindUnique.mockResolvedValue({
        ...baseLead,
        notes: [
          {
            id: "650e8400-e29b-41d4-a716-446655440001",
            leadId: baseLead.id,
            note: "First note",
            createdAt: new Date("2026-11-30T15:30:00.000Z"),
          },
          {
            id: "650e8400-e29b-41d4-a716-446655440002",
            leadId: baseLead.id,
            note: "Second note",
            createdAt: new Date("2026-11-30T16:00:00.000Z"),
          },
        ],
      });

      const result = await getLeadById(baseLead.id);
      expect(result.notes.map((n) => n.note)).toEqual([
        "First note",
        "Second note",
      ]);
    });

    it("throws LEAD_NOT_FOUND for a missing lead", async () => {
      leadFindUnique.mockResolvedValue(null);

      await expect(
        getLeadById("550e8400-e29b-41d4-a716-446655440099"),
      ).rejects.toMatchObject({
        code: "LEAD_NOT_FOUND",
        statusCode: 404,
      });
    });
  });

  describe("updateLead", () => {
    it("allows new -> contacted with a note atomically", async () => {
      leadFindUnique.mockResolvedValue(baseLead);

      const updated = {
        ...baseLead,
        status: "contacted",
        updatedAt: new Date("2026-11-30T16:00:00.000Z"),
        notes: [
          {
            id: "650e8400-e29b-41d4-a716-446655440001",
            leadId: baseLead.id,
            note: "Called customer.",
            createdAt: new Date("2026-11-30T16:00:00.000Z"),
          },
        ],
      };

      transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          lead: {
            updateMany: vi.fn().mockResolvedValue({ count: 1 }),
            update: vi.fn(),
            findUniqueOrThrow: vi.fn().mockResolvedValue(updated),
          },
          leadNote: {
            create: vi.fn().mockResolvedValue(updated.notes[0]),
          },
        };
        return fn(tx);
      });

      const result = await updateLead(baseLead.id, {
        status: "contacted",
        note: "Called customer.",
      });

      expect(result.status).toBe("contacted");
      expect(result.notes).toHaveLength(1);
    });

    it("rejects disallowed transitions without appending a note", async () => {
      leadFindUnique.mockResolvedValue({
        ...baseLead,
        status: "closed_won",
      });

      await expect(
        updateLead(baseLead.id, {
          status: "contacted",
          note: "Should not be saved",
        }),
      ).rejects.toMatchObject({
        code: "INVALID_STATUS_TRANSITION",
        statusCode: 409,
      });

      expect(transaction).not.toHaveBeenCalled();
    });

    it("allows notes on a closed lead", async () => {
      leadFindUnique.mockResolvedValue({
        ...baseLead,
        status: "closed_lost",
      });

      const updated = {
        ...baseLead,
        status: "closed_lost",
        notes: [
          {
            id: "650e8400-e29b-41d4-a716-446655440003",
            leadId: baseLead.id,
            note: "Follow-up after close",
            createdAt: new Date("2026-11-30T17:00:00.000Z"),
          },
        ],
      };

      transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          lead: {
            updateMany: vi.fn(),
            update: vi.fn().mockResolvedValue(updated),
            findUniqueOrThrow: vi.fn().mockResolvedValue(updated),
          },
          leadNote: {
            create: vi.fn().mockResolvedValue(updated.notes[0]),
          },
        };
        return fn(tx);
      });

      const result = await updateLead(baseLead.id, {
        note: "Follow-up after close",
      });

      expect(result.status).toBe("closed_lost");
      expect(result.notes[0].note).toBe("Follow-up after close");
    });

    it("throws 404 when the lead does not exist", async () => {
      leadFindUnique.mockResolvedValue(null);

      await expect(
        updateLead("550e8400-e29b-41d4-a716-446655440099", {
          status: "contacted",
        }),
      ).rejects.toMatchObject({
        code: "LEAD_NOT_FOUND",
        statusCode: 404,
      });
    });

    it.each([
      ["new", "contacted"],
      ["contacted", "qualified"],
      ["contacted", "closed_lost"],
      ["qualified", "closed_won"],
      ["qualified", "closed_lost"],
    ] as const)("allows %s -> %s", async (from, to) => {
      leadFindUnique.mockResolvedValue({ ...baseLead, status: from });

      const updated = {
        ...baseLead,
        status: to,
        notes: [],
      };

      transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          lead: {
            updateMany: vi.fn().mockResolvedValue({ count: 1 }),
            update: vi.fn(),
            findUniqueOrThrow: vi.fn().mockResolvedValue(updated),
          },
          leadNote: { create: vi.fn() },
        };
        return fn(tx);
      });

      const result = await updateLead(baseLead.id, { status: to });
      expect(result.status).toBe(to);
    });
  });
});
