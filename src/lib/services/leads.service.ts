import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { conflict, notFound } from "@/lib/errors/api-error";
import { normalizeCanadianPhone } from "@/lib/phone/normalize-canadian-phone";
import {
  canTransition,
  isLeadStatus,
  type LeadStatus,
} from "@/lib/status/transitions";
import type {
  CreateLeadInput,
  ListLeadsQuery,
  PatchLeadInput,
} from "@/lib/validation/leads.schemas";
import {
  serializeLead,
  serializeLeadDetail,
} from "@/lib/services/leads.serializer";

function isUniquePhoneViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002" &&
    Array.isArray(error.meta?.target) &&
    (error.meta.target as string[]).includes("phone")
  );
}

export async function createLead(input: CreateLeadInput) {
  const phone = normalizeCanadianPhone(input.phone);

  try {
    const lead = await prisma.lead.create({
      data: {
        name: input.name,
        phone,
        email: input.email,
        source: input.source,
        budget:
          input.budget === null || input.budget === undefined
            ? null
            : new Prisma.Decimal(input.budget.toFixed(2)),
        lookingFor: input.looking_for,
        status: "new",
      },
    });

    return serializeLead(lead);
  } catch (error) {
    if (isUniquePhoneViolation(error)) {
      throw conflict(
        "DUPLICATE_LEAD",
        "A lead with this phone number already exists.",
      );
    }
    throw error;
  }
}

export async function listLeads(query: ListLeadsQuery) {
  const where: Prisma.LeadWhereInput = {};

  if (query.status) {
    where.status = query.status;
  }
  if (query.source) {
    where.source = query.source;
  }

  const skip = (query.page - 1) * query.limit;

  const [total, leads] = await prisma.$transaction([
    prisma.lead.count({ where }),
    prisma.lead.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take: query.limit,
    }),
  ]);

  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);

  return {
    data: leads.map(serializeLead),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      total_pages: totalPages,
    },
  };
}

export async function getLeadById(id: string) {
  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      notes: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!lead) {
    throw notFound("LEAD_NOT_FOUND", "Lead not found.");
  }

  return serializeLeadDetail(lead);
}

export async function updateLead(id: string, input: PatchLeadInput) {
  const existing = await prisma.lead.findUnique({
    where: { id },
  });

  if (!existing) {
    throw notFound("LEAD_NOT_FOUND", "Lead not found.");
  }

  if (!isLeadStatus(existing.status)) {
    throw conflict(
      "INVALID_STATUS_TRANSITION",
      `The lead has an unrecognized status: ${existing.status}.`,
    );
  }

  const currentStatus = existing.status as LeadStatus;

  if (input.status !== undefined) {
    if (!canTransition(currentStatus, input.status)) {
      throw conflict(
        "INVALID_STATUS_TRANSITION",
        `The lead cannot move from ${currentStatus} to ${input.status}.`,
      );
    }
  }

  const statusChanged =
    input.status !== undefined && input.status !== currentStatus;

  try {
    const updated = await prisma.$transaction(async (tx) => {
      if (statusChanged) {
        const result = await tx.lead.updateMany({
          where: { id, status: currentStatus },
          data: { status: input.status },
        });

        if (result.count === 0) {
          throw conflict(
            "INVALID_STATUS_TRANSITION",
            `The lead cannot move from ${currentStatus} to ${input.status}.`,
          );
        }
      } else if (input.note !== undefined) {
        // Touch updated_at when only a note is appended.
        await tx.lead.update({
          where: { id },
          data: { updatedAt: new Date() },
        });
      }

      if (input.note !== undefined) {
        await tx.leadNote.create({
          data: {
            leadId: id,
            note: input.note,
          },
        });
      }

      return tx.lead.findUniqueOrThrow({
        where: { id },
        include: {
          notes: {
            orderBy: { createdAt: "asc" },
          },
        },
      });
    });

    return serializeLeadDetail(updated);
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      (error as { code: string }).code === "INVALID_STATUS_TRANSITION"
    ) {
      throw error;
    }
    throw error;
  }
}
