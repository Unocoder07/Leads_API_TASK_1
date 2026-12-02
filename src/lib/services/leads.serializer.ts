import type { Lead, LeadNote, Prisma } from "@prisma/client";

type LeadWithNotes = Lead & { notes?: LeadNote[] };

function serializeBudget(
  budget: Prisma.Decimal | null,
): number | null {
  if (budget === null) return null;
  return Number(budget.toString());
}

export function serializeLead(lead: Lead) {
  return {
    id: lead.id,
    name: lead.name,
    phone: lead.phone,
    email: lead.email,
    source: lead.source,
    budget: serializeBudget(lead.budget),
    looking_for: lead.lookingFor,
    status: lead.status,
    created_at: lead.createdAt.toISOString(),
    updated_at: lead.updatedAt.toISOString(),
  };
}

export function serializeLeadNote(note: LeadNote) {
  return {
    id: note.id,
    note: note.note,
    created_at: note.createdAt.toISOString(),
  };
}

export function serializeLeadDetail(lead: LeadWithNotes) {
  return {
    ...serializeLead(lead),
    notes: (lead.notes ?? []).map(serializeLeadNote),
  };
}
