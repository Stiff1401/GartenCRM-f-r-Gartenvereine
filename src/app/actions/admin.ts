"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { platformBillingRecords, tenants } from "@/db/schema";
import { getCurrentAuth, switchSessionTenant } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import type { ActionState } from "./auth";

const updateTenantSchema = z.object({
  tenantId: z.string().uuid(),
  status: z.enum(["trial", "active", "suspended", "cancelled"]),
  planTier: z.enum(["trial", "small", "medium", "large", "enterprise"]),
  maxPlots: z.coerce.number().int().min(1).max(10000),
  monthlyPriceCents: z.coerce.number().int().min(0).max(1000000),
  billingNotes: z.string().trim().optional(),
});

export async function adminUpdateTenantAction(
  formData: FormData
): Promise<void> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.user.isSuperAdmin) return;

  const parsed = updateTenantSchema.safeParse({
    tenantId: formData.get("tenantId"),
    status: formData.get("status"),
    planTier: formData.get("planTier"),
    maxPlots: formData.get("maxPlots"),
    monthlyPriceCents: formData.get("monthlyPriceCents"),
    billingNotes: formData.get("billingNotes") ?? undefined,
  });

  if (!parsed.success) return;

  const d = parsed.data;
  const [existing] = await db
    .select()
    .from(tenants)
    .where(eq(tenants.id, d.tenantId))
    .limit(1);

  if (!existing) return;

  await db
    .update(tenants)
    .set({
      status: d.status,
      planTier: d.planTier,
      maxPlots: d.maxPlots,
      monthlyPriceCents: d.monthlyPriceCents,
      billingNotes: d.billingNotes ?? existing.billingNotes,
      activatedAt:
        d.status === "active" && !existing.activatedAt
          ? new Date()
          : existing.activatedAt,
      activatedByUserId:
        d.status === "active" && !existing.activatedByUserId
          ? auth.user.id
          : existing.activatedByUserId,
      updatedAt: new Date(),
    })
    .where(eq(tenants.id, d.tenantId));

  await recordAuditLog({
    tenantId: d.tenantId,
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    action: "status_change",
    entityType: "tenant",
    entityId: d.tenantId,
    summary: `Plattform-Betreiber aktualisierte Tarif (${d.planTier}) & Status (${d.status}).`,
    beforeData: {
      status: existing.status,
      planTier: existing.planTier,
      maxPlots: existing.maxPlots,
    },
    afterData: {
      status: d.status,
      planTier: d.planTier,
      maxPlots: d.maxPlots,
    },
  });

  revalidatePath("/admin");
}

const invoiceSchema = z.object({
  tenantId: z.string().uuid(),
  invoiceNumber: z.string().trim().min(3),
  periodStart: z.string().trim().min(4),
  periodEnd: z.string().trim().min(4),
  amountEuro: z.coerce.number().min(0),
  notes: z.string().trim().optional(),
});

export async function adminCreatePlatformInvoiceAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.user.isSuperAdmin) {
    return { error: "Nur Plattform-Betreiber dürfen SaaS-Rechnungen erstellen." };
  }

  const parsed = invoiceSchema.safeParse({
    tenantId: formData.get("tenantId"),
    invoiceNumber: formData.get("invoiceNumber"),
    periodStart: formData.get("periodStart"),
    periodEnd: formData.get("periodEnd"),
    amountEuro: formData.get("amountEuro"),
    notes: formData.get("notes") ?? undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Rechnungsdaten." };
  }

  const d = parsed.data;
  const amountCents = Math.round(d.amountEuro * 100);

  await db.insert(platformBillingRecords).values({
    tenantId: d.tenantId,
    invoiceNumber: d.invoiceNumber,
    periodStart: d.periodStart,
    periodEnd: d.periodEnd,
    amountCents,
    status: "sent",
    notes: d.notes || null,
    issuedAt: new Date(),
  });

  await recordAuditLog({
    tenantId: d.tenantId,
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    action: "create",
    entityType: "platform_billing_record",
    summary: `Plattform-Rechnung ${d.invoiceNumber} über ${(amountCents / 100).toFixed(2)} € erstellt.`,
  });

  revalidatePath("/admin");
  return { success: `Rechnung ${d.invoiceNumber} angelegt.` };
}

export async function adminMarkInvoicePaidAction(
  formData: FormData
): Promise<void> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.user.isSuperAdmin) return;

  const invoiceId = String(formData.get("invoiceId") ?? "");
  if (!invoiceId) return;

  await db
    .update(platformBillingRecords)
    .set({ status: "paid", paidAt: new Date() })
    .where(eq(platformBillingRecords.id, invoiceId));

  revalidatePath("/admin");
}

export async function adminInspectTenantAction(
  formData: FormData
): Promise<void> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.user.isSuperAdmin) redirect("/login");

  const tenantId = String(formData.get("tenantId") ?? "");
  if (!tenantId) return;

  await switchSessionTenant(auth.sessionId, auth.user.id, true, tenantId);
  redirect("/app");
}
