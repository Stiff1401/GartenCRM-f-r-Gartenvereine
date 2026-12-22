"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import {
  facilities,
  leaseParties,
  leases,
  members,
  plots,
  securityDeposits,
  waitlistEntries,
} from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { computeBkleinggTerminationEndDate } from "@/lib/bkleingg";
import type { ActionState } from "./auth";

const memberSchema = z.object({
  memberNumber: z.string().trim().optional(),
  memberType: z.enum([
    "active_tenant",
    "co_tenant",
    "passive",
    "honorary",
    "former",
    "applicant",
  ]),
  salutation: z.string().trim().optional(),
  firstName: z.string().trim().min(1, "Vorname ist erforderlich."),
  lastName: z.string().trim().min(1, "Nachname ist erforderlich."),
  street: z.string().trim().optional(),
  postalCode: z.string().trim().optional(),
  city: z.string().trim().optional(),
  email: z.string().trim().email("Ungültige E-Mail.").or(z.literal("")),
  phone: z.string().trim().optional(),
  birthDate: z.string().trim().optional(),
  joinedAt: z.string().trim().optional(),
  preferredDispatch: z.enum(["email", "post"]).default("email"),
  notes: z.string().trim().optional(),
});

export async function createMemberAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) {
    return { error: "Keine aktive Vereinssitzung." };
  }
  if (!canAccessPermission(auth, "members:write")) {
    return { error: "Keine Berechtigung zum Anlegen von Mitgliedern." };
  }

  const parsed = memberSchema.safeParse({
    memberNumber: formData.get("memberNumber") ?? undefined,
    memberType: formData.get("memberType") || "active_tenant",
    salutation: formData.get("salutation") ?? undefined,
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    street: formData.get("street") ?? undefined,
    postalCode: formData.get("postalCode") ?? undefined,
    city: formData.get("city") ?? undefined,
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? undefined,
    birthDate: formData.get("birthDate") ?? undefined,
    joinedAt: formData.get("joinedAt") ?? undefined,
    preferredDispatch: formData.get("preferredDispatch") || "email",
    notes: formData.get("notes") ?? undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben." };
  }

  const d = parsed.data;
  const [created] = await db
    .insert(members)
    .values({
      tenantId: auth.activeTenant.id,
      memberNumber: d.memberNumber || null,
      memberType: d.memberType,
      salutation: d.salutation || null,
      firstName: d.firstName,
      lastName: d.lastName,
      street: d.street || null,
      postalCode: d.postalCode || null,
      city: d.city || null,
      email: d.email || null,
      phone: d.phone || null,
      birthDate: d.birthDate || null,
      joinedAt: d.joinedAt || null,
      preferredDispatch: d.preferredDispatch,
      notes: d.notes || null,
    })
    .returning();

  await recordAuditLog({
    tenantId: auth.activeTenant.id,
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    action: "create",
    entityType: "member",
    entityId: created.id,
    summary: `Mitglied "${created.firstName} ${created.lastName}" (${created.memberType}) angelegt.`,
  });

  revalidatePath("/app/members");
  revalidatePath("/app/leases");
  revalidatePath("/app/waitlist");
  return {
    success: `Mitglied "${created.firstName} ${created.lastName}" wurde angelegt.`,
  };
}

export async function createMemberFormAction(formData: FormData): Promise<void> {
  await createMemberAction({}, formData);
}

const leaseSchema = z.object({
  plotId: z.string().uuid("Bitte Parzelle wählen."),
  primaryMemberId: z.string().uuid("Bitte Hauptpächter wählen."),
  coMemberId: z.string().uuid().optional().or(z.literal("")),
  contractNumber: z.string().trim().min(2, "Vertragsnummer erforderlich."),
  leaseType: z.enum(["sublease", "special"]).default("sublease"),
  startDate: z.string().trim().min(4),
  depositEuro: z.coerce.number().min(0).default(250),
  depositPaid: z.boolean().default(false),
  admissionFeeEuro: z.coerce.number().min(0).default(0),
  notes: z.string().trim().optional(),
});

export async function createLeaseAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) {
    return { error: "Keine aktive Vereinssitzung." };
  }
  if (!canAccessPermission(auth, "leases:write")) {
    return { error: "Keine Berechtigung zum Anlegen von Pachtverträgen." };
  }

  const parsed = leaseSchema.safeParse({
    plotId: formData.get("plotId"),
    primaryMemberId: formData.get("primaryMemberId"),
    coMemberId: formData.get("coMemberId") || "",
    contractNumber: formData.get("contractNumber"),
    leaseType: formData.get("leaseType") || "sublease",
    startDate: formData.get("startDate"),
    depositEuro: formData.get("depositEuro") ?? 250,
    depositPaid: formData.get("depositPaid") === "on",
    admissionFeeEuro: formData.get("admissionFeeEuro") ?? 0,
    notes: formData.get("notes") ?? undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Vertragsdaten." };
  }

  const d = parsed.data;
  const tenantId = auth.activeTenant.id;

  if (d.coMemberId && d.coMemberId === d.primaryMemberId) {
    return { error: "Hauptpächter und Mitpächter müssen unterschiedliche Personen sein." };
  }

  const [selectedPlot] = await db.select().from(plots).where(and(eq(plots.id, d.plotId), eq(plots.tenantId, tenantId))).limit(1);
  if (!selectedPlot || selectedPlot.status !== "vacant") {
    return { error: "Die gewählte Parzelle ist nicht verfügbar." };
  }
  const memberIds = [d.primaryMemberId, ...(d.coMemberId ? [d.coMemberId] : [])];
  const selectedMembers = await db.select({ id: members.id }).from(members).where(and(eq(members.tenantId, tenantId), inArray(members.id, memberIds)));
  if (selectedMembers.length !== memberIds.length) {
    return { error: "Ein ausgewähltes Mitglied gehört nicht zu diesem Verein." };
  }

  const [dupContract] = await db
    .select({ id: leases.id })
    .from(leases)
    .where(
      and(
        eq(leases.tenantId, tenantId),
        eq(leases.contractNumber, d.contractNumber)
      )
    )
    .limit(1);

  if (dupContract) {
    return { error: `Vertragsnummer "${d.contractNumber}" existiert bereits.` };
  }

  const depositCents = Math.round(d.depositEuro * 100);
  const admissionFeeCents = Math.round(d.admissionFeeEuro * 100);

  await db.transaction(async (tx) => {
    const [createdLease] = await tx
      .insert(leases)
      .values({
        tenantId,
        plotId: d.plotId,
        contractNumber: d.contractNumber,
        leaseType: d.leaseType,
        status: "active",
        startDate: d.startDate,
        admissionFeeCents,
        notes: d.notes || null,
      })
      .returning();

    await tx.insert(leaseParties).values({
      tenantId,
      leaseId: createdLease.id,
      memberId: d.primaryMemberId,
      role: "primary_tenant",
    });

    await tx
      .update(members)
      .set({ memberType: "active_tenant", updatedAt: new Date() })
      .where(and(eq(members.id, d.primaryMemberId), eq(members.tenantId, tenantId)));

    if (d.coMemberId) {
      await tx.insert(leaseParties).values({
        tenantId,
        leaseId: createdLease.id,
        memberId: d.coMemberId,
        role: "co_tenant",
      });
    }

    await tx.insert(securityDeposits).values({
      tenantId,
      leaseId: createdLease.id,
      requiredAmountCents: depositCents,
      paidAmountCents: d.depositPaid ? depositCents : 0,
      paidAt: d.depositPaid ? d.startDate : null,
      status: d.depositPaid ? "paid" : "pending",
    });

    await tx
      .update(plots)
      .set({ status: "leased", updatedAt: new Date() })
      .where(and(eq(plots.id, d.plotId), eq(plots.tenantId, tenantId)));
  });

  await recordAuditLog({
    tenantId,
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    action: "create",
    entityType: "lease",
    summary: `Unterpachtvertrag ${d.contractNumber} geschlossen.`,
  });

  revalidatePath("/app/leases");
  revalidatePath("/app/plots");
  revalidatePath("/app/facilities");
  revalidatePath("/app/members");
  return { success: `Unterpachtvertrag ${d.contractNumber} angelegt.` };
}

export async function createLeaseFormAction(formData: FormData): Promise<void> {
  await createLeaseAction({}, formData);
}

export async function terminateLeaseAction(formData: FormData): Promise<void> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) return;
  if (!canAccessPermission(auth, "leases:write")) return;

  const leaseId = String(formData.get("leaseId") ?? "");
  const receivedAt = String(formData.get("terminationReceivedAt") ?? "");
  const customEndDate = String(formData.get("endDate") ?? "").trim();

  if (!leaseId || !receivedAt) return;

  const [lease] = await db
    .select()
    .from(leases)
    .where(
      and(eq(leases.id, leaseId), eq(leases.tenantId, auth.activeTenant.id))
    )
    .limit(1);

  if (!lease) return;

  const calculated = computeBkleinggTerminationEndDate(receivedAt);
  const endDate = customEndDate || calculated.endDate;

  await db.transaction(async (tx) => {
    await tx
      .update(leases)
      .set({
        status: "terminated",
        terminationReceivedAt: receivedAt,
        endDate,
        updatedAt: new Date(),
      })
      .where(eq(leases.id, lease.id));

    await tx
      .update(plots)
      .set({ status: "terminated", updatedAt: new Date() })
      .where(eq(plots.id, lease.plotId));
  });

  await recordAuditLog({
    tenantId: auth.activeTenant.id,
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    action: "status_change",
    entityType: "lease",
    entityId: lease.id,
    summary: `Vertrag ${lease.contractNumber} gekündigt (Eingang ${receivedAt}, Ende ${endDate}).`,
  });

  revalidatePath("/app/leases");
  revalidatePath("/app/plots");
  revalidatePath("/app/facilities");
}

export async function updateDepositStatusAction(
  formData: FormData
): Promise<void> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) return;
  if (!canAccessPermission(auth, "leases:write")) return;

  const depositId = String(formData.get("depositId") ?? "");
  const nextStatus = String(formData.get("status") ?? "");
  const validStatus = z
    .enum(["pending", "paid", "partially_refunded", "refunded"])
    .safeParse(nextStatus);

  if (!depositId || !validStatus.success) return;

  const [dep] = await db
    .select()
    .from(securityDeposits)
    .where(
      and(
        eq(securityDeposits.id, depositId),
        eq(securityDeposits.tenantId, auth.activeTenant.id)
      )
    )
    .limit(1);

  if (!dep) return;

  const today = new Date().toISOString().slice(0, 10);
  await db
    .update(securityDeposits)
    .set({
      status: validStatus.data,
      paidAmountCents:
        validStatus.data === "paid"
          ? dep.requiredAmountCents
          : dep.paidAmountCents,
      paidAt: validStatus.data === "paid" ? dep.paidAt ?? today : dep.paidAt,
      refundedAmountCents:
        validStatus.data === "refunded"
          ? dep.paidAmountCents
          : dep.refundedAmountCents,
      refundedAt: validStatus.data === "refunded" ? today : dep.refundedAt,
      updatedAt: new Date(),
    })
    .where(eq(securityDeposits.id, dep.id));

  revalidatePath("/app/leases");
}

const waitlistSchema = z.object({
  memberId: z.string().uuid("Bitte Bewerber wählen."),
  preferredFacilityId: z.string().uuid().optional().or(z.literal("")),
  appliedAt: z.string().trim().min(4),
  priorityScore: z.coerce.number().int().min(0).max(1000).default(50),
  minAreaSqm: z.coerce.number().int().min(0).optional(),
  maxAreaSqm: z.coerce.number().int().min(0).optional(),
  notes: z.string().trim().optional(),
});

export async function createWaitlistEntryAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) {
    return { error: "Keine aktive Vereinssitzung." };
  }
  if (!canAccessPermission(auth, "leases:write")) {
    return { error: "Keine Berechtigung für die Warteliste." };
  }

  const parsed = waitlistSchema.safeParse({
    memberId: formData.get("memberId"),
    preferredFacilityId: formData.get("preferredFacilityId") || "",
    appliedAt: formData.get("appliedAt") || new Date().toISOString().slice(0, 10),
    priorityScore: formData.get("priorityScore") ?? 50,
    minAreaSqm: formData.get("minAreaSqm") || undefined,
    maxAreaSqm: formData.get("maxAreaSqm") || undefined,
    notes: formData.get("notes") ?? undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben." };
  }

  const d = parsed.data;
  const [selectedMember] = await db.select({ id: members.id }).from(members).where(and(eq(members.id, d.memberId), eq(members.tenantId, auth.activeTenant.id))).limit(1);
  if (!selectedMember) return { error: "Der Bewerber gehört nicht zu diesem Verein." };
  if (d.preferredFacilityId) {
    const [selectedFacility] = await db.select({ id: facilities.id }).from(facilities).where(and(eq(facilities.id, d.preferredFacilityId), eq(facilities.tenantId, auth.activeTenant.id))).limit(1);
    if (!selectedFacility) return { error: "Die gewählte Anlage gehört nicht zu diesem Verein." };
  }
  await db.insert(waitlistEntries).values({
    tenantId: auth.activeTenant.id,
    memberId: d.memberId,
    preferredFacilityId: d.preferredFacilityId || null,
    appliedAt: d.appliedAt,
    priorityScore: d.priorityScore,
    minAreaSqm: d.minAreaSqm ?? null,
    maxAreaSqm: d.maxAreaSqm ?? null,
    status: "waiting",
    notes: d.notes || null,
  });

  await recordAuditLog({
    tenantId: auth.activeTenant.id,
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    action: "create",
    entityType: "waitlist_entry",
    summary: `Bewerber auf die Warteliste aufgenommen (Priorität ${d.priorityScore}).`,
  });

  revalidatePath("/app/waitlist");
  return { success: "Eintrag auf der Warteliste gespeichert." };
}

export async function createWaitlistEntryFormAction(formData: FormData): Promise<void> {
  await createWaitlistEntryAction({}, formData);
}

export async function assignWaitlistToPlotAction(
  formData: FormData
): Promise<void> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) return;
  if (!canAccessPermission(auth, "leases:write")) return;

  const waitlistId = String(formData.get("waitlistId") ?? "");
  const plotId = String(formData.get("plotId") ?? "");
  if (!waitlistId || !plotId) return;

  const tenantId = auth.activeTenant.id;
  const [entry] = await db
    .select()
    .from(waitlistEntries)
    .where(
      and(
        eq(waitlistEntries.id, waitlistId),
        eq(waitlistEntries.tenantId, tenantId)
      )
    )
    .limit(1);

  const [plot] = await db
    .select()
    .from(plots)
    .where(and(eq(plots.id, plotId), eq(plots.tenantId, tenantId)))
    .limit(1);

  if (!entry || !plot) return;
  if (entry.status !== "waiting" || plot.status !== "vacant") return;
  if (entry.preferredFacilityId && entry.preferredFacilityId !== plot.facilityId) return;

  const today = new Date().toISOString().slice(0, 10);
  const year = today.slice(0, 4);
  const contractNumber = `UV-${year}-${plot.plotNumber}-${Math.floor(10 + Math.random() * 89)}`;

  await db.transaction(async (tx) => {
    const [createdLease] = await tx
      .insert(leases)
      .values({
        tenantId,
        plotId: plot.id,
        contractNumber,
        leaseType: "sublease",
        status: "active",
        startDate: today,
        admissionFeeCents: 10000,
        notes: "Übernahme aus Warteliste.",
      })
      .returning();

    await tx.insert(leaseParties).values({
      tenantId,
      leaseId: createdLease.id,
      memberId: entry.memberId,
      role: "primary_tenant",
    });

    await tx.insert(securityDeposits).values({
      tenantId,
      leaseId: createdLease.id,
      requiredAmountCents: 25000,
      paidAmountCents: 0,
      status: "pending",
    });

    await tx
      .update(members)
      .set({
        memberType: "active_tenant",
        joinedAt: today,
        updatedAt: new Date(),
      })
      .where(and(eq(members.id, entry.memberId), eq(members.tenantId, tenantId)));

    await tx
      .update(plots)
      .set({ status: "leased", updatedAt: new Date() })
      .where(eq(plots.id, plot.id));

    await tx
      .update(waitlistEntries)
      .set({
        status: "accepted",
        assignedPlotId: plot.id,
        updatedAt: new Date(),
      })
      .where(eq(waitlistEntries.id, entry.id));
  });

  await recordAuditLog({
    tenantId,
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    action: "create",
    entityType: "lease",
    summary: `Wartelisten-Bewerber Parzelle ${plot.plotNumber} zugewiesen (Vertrag ${contractNumber}).`,
  });

  revalidatePath("/app/waitlist");
  revalidatePath("/app/leases");
  revalidatePath("/app/plots");
  revalidatePath("/app/facilities");
  revalidatePath("/app/members");
}
