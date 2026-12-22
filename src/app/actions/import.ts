"use server";

import { and, count, desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { db } from "@/db";
import { facilities, leaseParties, leases, members, meterReadings, meters, plots, sepaMandates } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { encryptSecret } from "@/lib/crypto";

const importPlotRowSchema = z.object({
  facilityName: z.string().trim().min(1),
  plotNumber: z.string().trim().min(1),
  areaSqm: z.coerce.number().positive(),
  extraAreaSqm: z.coerce.number().min(0).default(0),
  status: z
    .enum(["leased", "terminated", "vacant", "in_valuation", "inactive"])
    .default("vacant"),
  hasElectricity: z.boolean().default(true),
  hasSeasonalWater: z.boolean().default(true),
});

const importMemberRowSchema = z.object({
  memberNumber: z.string().trim().optional(),
  memberType: z
    .enum([
      "active_tenant",
      "co_tenant",
      "passive",
      "honorary",
      "former",
      "applicant",
    ])
    .default("active_tenant"),
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  email: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  street: z.string().trim().optional(),
  postalCode: z.string().trim().optional(),
  city: z.string().trim().optional(),
  preferredDispatch: z.enum(["email", "post"]).default("email"),
});

export interface ImportResult {
  ok: boolean;
  importedCount: number;
  skippedCount: number;
  errors: string[];
}

export async function importPlotsBatchAction(
  rows: Array<Record<string, string>>
): Promise<ImportResult> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) {
    return {
      ok: false,
      importedCount: 0,
      skippedCount: 0,
      errors: ["Keine aktive Vereinssitzung."],
    };
  }
  if (!canAccessPermission(auth, "plots:write")) {
    return {
      ok: false,
      importedCount: 0,
      skippedCount: 0,
      errors: ["Keine Berechtigung zum Importieren von Parzellen."],
    };
  }

  const tenantId = auth.activeTenant.id;
  const [{ value: existingPlotCount }] = await db
    .select({ value: count() })
    .from(plots)
    .where(eq(plots.tenantId, tenantId));

  let remainingQuota = Math.max(0, auth.activeTenant.maxPlots - existingPlotCount);
  let importedCount = 0;
  let skippedCount = 0;
  const errors: string[] = [];

  for (let i = 0; i < rows.length; i++) {
    const raw = rows[i];
    const parsed = importPlotRowSchema.safeParse({
      facilityName: raw.facilityName || "Hauptanlage",
      plotNumber: raw.plotNumber,
      areaSqm: raw.areaSqm?.replace(",", "."),
      extraAreaSqm: (raw.extraAreaSqm || "0").replace(",", "."),
      status: raw.status || "vacant",
      hasElectricity: !["0", "nein", "false"].includes(
        (raw.hasElectricity || "ja").toLowerCase()
      ),
      hasSeasonalWater: !["0", "nein", "false"].includes(
        (raw.hasSeasonalWater || "ja").toLowerCase()
      ),
    });

    if (!parsed.success) {
      skippedCount++;
      errors.push(`Zeile ${i + 1}: Ungültige Parzellenwerte.`);
      continue;
    }

    if (remainingQuota <= 0) {
      skippedCount++;
      errors.push(
        `Zeile ${i + 1}: Parzellenlimit (${auth.activeTenant.maxPlots}) erreicht.`
      );
      continue;
    }

    let [facility] = await db
      .select()
      .from(facilities)
      .where(
        and(
          eq(facilities.tenantId, tenantId),
          eq(facilities.name, parsed.data.facilityName)
        )
      )
      .limit(1);

    if (!facility) {
      [facility] = await db
        .insert(facilities)
        .values({ tenantId, name: parsed.data.facilityName })
        .returning();
    }

    const [dup] = await db
      .select({ id: plots.id })
      .from(plots)
      .where(
        and(
          eq(plots.tenantId, tenantId),
          eq(plots.facilityId, facility.id),
          eq(plots.plotNumber, parsed.data.plotNumber)
        )
      )
      .limit(1);

    if (dup) {
      skippedCount++;
      errors.push(
        `Zeile ${i + 1}: Parzelle "${parsed.data.plotNumber}" existiert bereits.`
      );
      continue;
    }

    const idx = existingPlotCount + importedCount;
    await db.insert(plots).values({
      tenantId,
      facilityId: facility.id,
      plotNumber: parsed.data.plotNumber,
      areaSqm: parsed.data.areaSqm.toFixed(2),
      extraAreaSqm: parsed.data.extraAreaSqm.toFixed(2),
      status: parsed.data.status,
      hasElectricity: parsed.data.hasElectricity,
      hasSeasonalWater: parsed.data.hasSeasonalWater,
      mapGeometry: {
        x: 6 + (idx % 4) * 22,
        y: 12 + (Math.floor(idx / 4) % 3) * 28,
        w: 18,
        h: 22,
      },
    });

    importedCount++;
    remainingQuota--;
  }

  if (importedCount > 0) {
    await recordAuditLog({
      tenantId,
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      action: "create",
      entityType: "plot_import",
      summary: `CSV-Import: ${importedCount} Parzellen importiert (${skippedCount} übersprungen).`,
    });
  }

  revalidatePath("/app/plots");
  revalidatePath("/app/facilities");
  return { ok: true, importedCount, skippedCount, errors };
}

export async function importMembersBatchAction(
  rows: Array<Record<string, string>>
): Promise<ImportResult> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) {
    return {
      ok: false,
      importedCount: 0,
      skippedCount: 0,
      errors: ["Keine aktive Vereinssitzung."],
    };
  }
  if (!canAccessPermission(auth, "members:write")) {
    return {
      ok: false,
      importedCount: 0,
      skippedCount: 0,
      errors: ["Keine Berechtigung zum Importieren von Mitgliedern."],
    };
  }

  const tenantId = auth.activeTenant.id;
  const memberNumbers = new Set((await db.select({ memberNumber: members.memberNumber }).from(members).where(eq(members.tenantId, tenantId))).map(row => row.memberNumber?.trim().toLowerCase()).filter((value): value is string => Boolean(value)));
  let importedCount = 0;
  let skippedCount = 0;
  const errors: string[] = [];

  for (let i = 0; i < rows.length; i++) {
    const raw = rows[i];
    const parsed = importMemberRowSchema.safeParse({
      memberNumber: raw.memberNumber || undefined,
      memberType: raw.memberType || "active_tenant",
      firstName: raw.firstName,
      lastName: raw.lastName,
      email: raw.email || undefined,
      phone: raw.phone || undefined,
      street: raw.street || undefined,
      postalCode: raw.postalCode || undefined,
      city: raw.city || undefined,
      preferredDispatch:
        raw.preferredDispatch === "post" || !raw.email ? "post" : "email",
    });

    if (!parsed.success) {
      skippedCount++;
      errors.push(`Zeile ${i + 1}: Vor- oder Nachname fehlt / ungültig.`);
      continue;
    }

    const memberNumber = parsed.data.memberNumber?.trim();
    if (memberNumber && memberNumbers.has(memberNumber.toLowerCase())) {
      skippedCount++;
      errors.push(`Zeile ${i + 1}: Mitgliedsnummer "${memberNumber}" ist bereits vorhanden oder wurde in dieser Datei schon importiert.`);
      continue;
    }

    await db.insert(members).values({
      tenantId,
      memberNumber: memberNumber || null,
      memberType: parsed.data.memberType,
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      email: parsed.data.email || null,
      phone: parsed.data.phone || null,
      street: parsed.data.street || null,
      postalCode: parsed.data.postalCode || null,
      city: parsed.data.city || null,
      preferredDispatch: parsed.data.preferredDispatch,
    });
    if (memberNumber) memberNumbers.add(memberNumber.toLowerCase());
    importedCount++;
  }

  if (importedCount > 0) {
    await recordAuditLog({
      tenantId,
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      action: "create",
      entityType: "member_import",
      summary: `CSV-Import: ${importedCount} Mitglieder importiert (${skippedCount} übersprungen).`,
    });
  }

  revalidatePath("/app/members");
  revalidatePath("/app/leases");
  return { ok: true, importedCount, skippedCount, errors };
}

export type AdvancedImportKind = "leases" | "mandates" | "readings";

function validImportIban(iban: string) {
  const value = iban.replace(/\s/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(value)) return false;
  let remainder = 0;
  for (const char of value.slice(4) + value.slice(0, 4)) {
    const digits = /[A-Z]/.test(char) ? String(char.charCodeAt(0) - 55) : char;
    for (const digit of digits) remainder = (remainder * 10 + Number(digit)) % 97;
  }
  return remainder === 1;
}

export async function importAdvancedBatchAction(kind: AdvancedImportKind, rows: Array<Record<string, string>>): Promise<ImportResult> {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant) return { ok: false, importedCount: 0, skippedCount: 0, errors: ["Keine aktive Vereinssitzung."] };
  const permission = kind === "leases" ? "leases:write" : kind === "mandates" ? "finance.sepa:manage" : "meters:write";
  if (!canAccessPermission(auth, permission)) return { ok: false, importedCount: 0, skippedCount: rows.length, errors: ["Keine Berechtigung für diesen Import."] };
  if (!["leases", "mandates", "readings"].includes(kind)) return { ok: false, importedCount: 0, skippedCount: 0, errors: ["Importart ist ungültig."] };
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 5000) return { ok: false, importedCount: 0, skippedCount: 0, errors: ["Der Import muss zwischen 1 und 5.000 Datenzeilen enthalten."] };

  const tenantId = auth.activeTenant.id; let importedCount = 0; let skippedCount = 0; const errors: string[] = [];
  const tenantMembers = await db.select().from(members).where(eq(members.tenantId, tenantId));
  const memberByNumber = new Map(tenantMembers.filter(member => member.memberNumber).map(member => [member.memberNumber!.trim().toLowerCase(), member]));
  const skip = (index: number, message: string) => { skippedCount++; if (errors.length < 100) errors.push(`Zeile ${index + 1}: ${message}`); };

  if (kind === "leases") {
    const [tenantPlots, tenantFacilities, existing] = await Promise.all([
      db.select().from(plots).where(eq(plots.tenantId, tenantId)),
      db.select().from(facilities).where(eq(facilities.tenantId, tenantId)),
      db.select({ contractNumber: leases.contractNumber, plotId: leases.plotId, status: leases.status }).from(leases).where(eq(leases.tenantId, tenantId)),
    ]);
    const contractNumbers = new Set(existing.map(row => row.contractNumber.trim().toLowerCase()));
    const activePlotIds = new Set(existing.filter(row => row.status === "active").map(row => row.plotId));
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]; const contractNumber = row.contractNumber?.trim(); const member = memberByNumber.get((row.memberNumber ?? "").trim().toLowerCase());
      const facility = tenantFacilities.find(item => item.name.trim().toLowerCase() === (row.facilityName || "Hauptanlage").trim().toLowerCase());
      const plot = tenantPlots.find(item => item.plotNumber.trim().toLowerCase() === (row.plotNumber ?? "").trim().toLowerCase() && item.facilityId === facility?.id);
      const startDate = row.startDate?.trim() ?? ""; const endDate = row.endDate?.trim() || null;
      if (!contractNumber || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(startDate) || (endDate && !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(endDate)) || !["sublease", "special"].includes(row.leaseType || "sublease")) { skip(i, "Vertragsnummer, Vertragsart oder Vertragsdatum ungültig."); continue; }
      if (contractNumbers.has(contractNumber.toLowerCase())) { skip(i, `Vertragsnummer "${contractNumber}" existiert bereits.`); continue; }
      if (!member || !plot || !facility) { skip(i, "Mitgliedsnummer oder Kombination aus Anlage und Parzelle wurde nicht gefunden."); continue; }
      if (!endDate && activePlotIds.has(plot.id)) { skip(i, `Für Parzelle ${plot.plotNumber} existiert bereits ein aktiver Vertrag.`); continue; }
      try {
        await db.transaction(async tx => {
          const [lease] = await tx.insert(leases).values({ tenantId, plotId: plot.id, contractNumber, leaseType: (row.leaseType || "sublease") as "sublease" | "special", status: endDate ? "ended" : "active", startDate, endDate }).returning({ id: leases.id });
          await tx.insert(leaseParties).values({ tenantId, leaseId: lease.id, memberId: member.id, role: "primary_tenant" });
          if (!endDate) await tx.update(plots).set({ status: "leased" }).where(and(eq(plots.id, plot.id), eq(plots.tenantId, tenantId)));
        });
        contractNumbers.add(contractNumber.toLowerCase()); if (!endDate) activePlotIds.add(plot.id); importedCount++;
      } catch { skip(i, "Vertrag konnte wegen bestehender Zuordnung nicht gespeichert werden."); }
    }
    revalidatePath("/app/leases"); revalidatePath("/app/plots");
  }

  if (kind === "mandates") {
    const existing = await db.select({ mandateReference: sepaMandates.mandateReference, memberId: sepaMandates.memberId, status: sepaMandates.status }).from(sepaMandates).where(eq(sepaMandates.tenantId, tenantId));
    const references = new Set(existing.map(row => row.mandateReference.trim().toLowerCase()));
    const activeMemberIds = new Set(existing.filter(row => row.status === "active").map(row => row.memberId));
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]; const reference = row.mandateReference?.trim(); const member = memberByNumber.get((row.memberNumber ?? "").trim().toLowerCase()); const iban = row.iban?.replace(/\s/g, "").toUpperCase() ?? "";
      if (!reference || reference.length > 35 || !member || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(row.signedAt ?? "") || !validImportIban(iban) || (row.bic && !/^[A-Z0-9]{8}(?:[A-Z0-9]{3})?$/i.test(row.bic.trim()))) { skip(i, "Mitglied, Referenz, Unterschriftsdatum, IBAN oder BIC ungültig."); continue; }
      if (references.has(reference.toLowerCase())) { skip(i, `Mandatsreferenz "${reference}" existiert bereits.`); continue; }
      if (activeMemberIds.has(member.id)) { skip(i, `Für Mitglied ${member.memberNumber} existiert bereits ein aktives SEPA-Mandat.`); continue; }
      try { await db.insert(sepaMandates).values({ tenantId, memberId: member.id, mandateReference: reference, signedAt: row.signedAt, debtorIbanEncrypted: encryptSecret(iban), debtorBic: row.bic?.trim().toUpperCase() || null, status: "active" }); references.add(reference.toLowerCase()); activeMemberIds.add(member.id); importedCount++; }
      catch { skip(i, "Mandat konnte wegen einer bereits vergebenen Referenz nicht gespeichert werden."); }
    }
    revalidatePath("/app/finance");
  }

  if (kind === "readings") {
    const tenantMeters = await db.select().from(meters).where(eq(meters.tenantId, tenantId));
    const orderedRows = rows.map((row, index) => ({ row, index })).sort((a, b) => (a.row.meterNumber ?? "").localeCompare(b.row.meterNumber ?? "") || (a.row.readingDate ?? "").localeCompare(b.row.readingDate ?? ""));
    for (const { row, index } of orderedRows) {
      const meter = tenantMeters.find(item => item.meterNumber.trim().toLowerCase() === (row.meterNumber ?? "").trim().toLowerCase()); const readingDate = row.readingDate?.trim() ?? ""; const value = Number((row.value ?? "").replace(",", ".")); const readingType = row.readingType || "annual";
      if (!meter || !/^\d{4}-\d{2}-\d{2}$/.test(readingDate) || !Number.isFinite(value) || value < 0 || !["annual", "interim", "replacement_out", "replacement_in", "estimated"].includes(readingType)) { skip(index, "Zählernummer, Datum, Stand oder Ablesungsart ungültig."); continue; }
      const [duplicate] = await db.select({ id: meterReadings.id }).from(meterReadings).where(and(eq(meterReadings.tenantId, tenantId), eq(meterReadings.meterId, meter.id), eq(meterReadings.readingDate, readingDate))).limit(1);
      if (duplicate) { skip(index, `Für Zähler ${meter.meterNumber} gibt es am ${readingDate} bereits eine Ablesung.`); continue; }
      const [last] = await db.select().from(meterReadings).where(and(eq(meterReadings.tenantId, tenantId), eq(meterReadings.meterId, meter.id))).orderBy(desc(meterReadings.readingDate), desc(meterReadings.createdAt)).limit(1);
      if (last && (readingDate < last.readingDate || (value < Number(last.value) && readingType !== "replacement_in"))) { skip(index, `Stand oder Datum liegt vor der vorhandenen Ablesung von Zähler ${meter.meterNumber}.`); continue; }
      try { await db.insert(meterReadings).values({ tenantId, meterId: meter.id, clientRequestId: `legacy-import-${randomUUID()}`, readingDate, value: value.toFixed(4), readingType: readingType as typeof meterReadings.$inferInsert.readingType, note: "Altdatenimport", recordedByUserId: auth.user.id }); importedCount++; }
      catch { skip(index, `Ablesung für Zähler ${meter.meterNumber} konnte nicht gespeichert werden.`); }
    }
    revalidatePath("/app/meters"); revalidatePath("/app/finance");
  }

  if (importedCount > 0) await recordAuditLog({ tenantId, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "create", entityType: `${kind}_import`, summary: `CSV-Import (${kind}): ${importedCount} Zeilen übernommen, ${skippedCount} übersprungen.` });
  return { ok: true, importedCount, skippedCount, errors };
}
