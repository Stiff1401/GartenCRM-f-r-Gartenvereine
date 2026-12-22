"use server";

import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { facilities, plots, pricingZones } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import type { ActionState } from "./auth";

const facilitySchema = z.object({
  name: z.string().trim().min(2, "Anlagenname ist erforderlich."),
  address: z.string().trim().optional(),
  description: z.string().trim().optional(),
  mapImageUrl: z.string().trim().optional(),
});

export async function createFacilityAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) {
    return { error: "Keine aktive Vereinssitzung." };
  }
  if (!canAccessPermission(auth, "facilities:write")) {
    return { error: "Keine Berechtigung zum Anlegen von Anlagen." };
  }

  const parsed = facilitySchema.safeParse({
    name: formData.get("name"),
    address: formData.get("address") ?? undefined,
    description: formData.get("description") ?? undefined,
    mapImageUrl: formData.get("mapImageUrl") ?? undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingabe." };
  }

  const [existing] = await db
    .select({ id: facilities.id })
    .from(facilities)
    .where(
      and(
        eq(facilities.tenantId, auth.activeTenant.id),
        eq(facilities.name, parsed.data.name)
      )
    )
    .limit(1);

  if (existing) {
    return { error: "Eine Anlage mit diesem Namen existiert bereits." };
  }

  const [created] = await db
    .insert(facilities)
    .values({
      tenantId: auth.activeTenant.id,
      name: parsed.data.name,
      address: parsed.data.address || null,
      description: parsed.data.description || null,
      mapImageUrl: parsed.data.mapImageUrl || null,
    })
    .returning();

  await recordAuditLog({
    tenantId: auth.activeTenant.id,
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    action: "create",
    entityType: "facility",
    entityId: created.id,
    summary: `Gartenanlage "${created.name}" angelegt.`,
  });

  revalidatePath("/app/facilities");
  revalidatePath("/app/plots");
  return { success: `Anlage "${created.name}" wurde angelegt.` };
}

export async function createFacilityFormAction(formData: FormData): Promise<void> {
  await createFacilityAction({}, formData);
}

export async function updateFacilityMapAction(
  formData: FormData
): Promise<void> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) return;
  if (!canAccessPermission(auth, "facilities:write")) return;

  const facilityId = String(formData.get("facilityId") ?? "");
  const mapImageUrl = String(formData.get("mapImageUrl") ?? "").trim();
  if (!facilityId) return;

  await db
    .update(facilities)
    .set({
      mapImageUrl: mapImageUrl || null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(facilities.id, facilityId),
        eq(facilities.tenantId, auth.activeTenant.id)
      )
    );

  revalidatePath("/app/facilities");
}

const zoneSchema = z.object({
  facilityId: z.string().uuid("Bitte Anlage wählen."),
  name: z.string().trim().min(2, "Zonenname erforderlich."),
  rentPerSqmEur: z.coerce
    .number()
    .min(0, "Pachtpreis muss >= 0 sein.")
    .max(50, "Unplausibler €/m²-Wert."),
  validFrom: z.string().trim().min(4),
  notes: z.string().trim().optional(),
});

export async function createPricingZoneAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) {
    return { error: "Keine aktive Vereinssitzung." };
  }
  if (!canAccessPermission(auth, "facilities:write")) {
    return { error: "Keine Berechtigung zum Anlegen von Pachtzonen." };
  }

  const parsed = zoneSchema.safeParse({
    facilityId: formData.get("facilityId"),
    name: formData.get("name"),
    rentPerSqmEur: formData.get("rentPerSqmEur"),
    validFrom: formData.get("validFrom") || "2026-01-01",
    notes: formData.get("notes") ?? undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Pachtzone." };
  }

  const [created] = await db
    .insert(pricingZones)
    .values({
      tenantId: auth.activeTenant.id,
      facilityId: parsed.data.facilityId,
      name: parsed.data.name,
      rentPerSqmEur: parsed.data.rentPerSqmEur.toFixed(4),
      validFrom: parsed.data.validFrom,
      notes: parsed.data.notes || null,
    })
    .returning();

  await recordAuditLog({
    tenantId: auth.activeTenant.id,
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    action: "create",
    entityType: "pricing_zone",
    entityId: created.id,
    summary: `Pachtzone "${created.name}" (${created.rentPerSqmEur} €/m²) angelegt.`,
  });

  revalidatePath("/app/facilities");
  revalidatePath("/app/plots");
  return { success: `Pachtzone "${created.name}" gespeichert.` };
}

export async function createPricingZoneFormAction(formData: FormData): Promise<void> {
  await createPricingZoneAction({}, formData);
}

const plotSchema = z.object({
  facilityId: z.string().uuid("Bitte Anlage wählen."),
  pricingZoneId: z.string().uuid().optional().or(z.literal("")),
  plotNumber: z.string().trim().min(1, "Parzellennummer ist erforderlich."),
  areaSqm: z.coerce.number().positive("Fläche muss > 0 m² sein."),
  extraAreaSqm: z.coerce.number().min(0).default(0),
  status: z
    .enum(["leased", "terminated", "vacant", "in_valuation", "inactive"])
    .default("vacant"),
  hasElectricity: z.boolean().default(false),
  hasSeasonalWater: z.boolean().default(false),
  hasYearRoundWater: z.boolean().default(false),
  hasSepticTank: z.boolean().default(false),
  cabinAreaSqm: z.string().trim().optional(),
  cabinBuildYear: z.string().trim().optional(),
  cabinProtected: z.boolean().default(false),
  notes: z.string().trim().optional(),
});

export async function createPlotAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) {
    return { error: "Keine aktive Vereinssitzung." };
  }
  if (!canAccessPermission(auth, "plots:write")) {
    return { error: "Keine Berechtigung zum Anlegen von Parzellen." };
  }

  const parsed = plotSchema.safeParse({
    facilityId: formData.get("facilityId"),
    pricingZoneId: formData.get("pricingZoneId") || "",
    plotNumber: formData.get("plotNumber"),
    areaSqm: formData.get("areaSqm"),
    extraAreaSqm: formData.get("extraAreaSqm") || 0,
    status: formData.get("status") || "vacant",
    hasElectricity: formData.get("hasElectricity") === "on",
    hasSeasonalWater: formData.get("hasSeasonalWater") === "on",
    hasYearRoundWater: formData.get("hasYearRoundWater") === "on",
    hasSepticTank: formData.get("hasSepticTank") === "on",
    cabinAreaSqm: formData.get("cabinAreaSqm") ?? undefined,
    cabinBuildYear: formData.get("cabinBuildYear") ?? undefined,
    cabinProtected: formData.get("cabinProtected") === "on",
    notes: formData.get("notes") ?? undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Parzellendaten." };
  }

  const tenantId = auth.activeTenant.id;
  if (parsed.data.pricingZoneId) {
    const [zone] = await db.select({ id: pricingZones.id }).from(pricingZones).where(and(eq(pricingZones.id, parsed.data.pricingZoneId), eq(pricingZones.facilityId, parsed.data.facilityId), eq(pricingZones.tenantId, tenantId))).limit(1);
    if (!zone) return { error: "Die Pachtzone gehört nicht zu dieser Anlage." };
  }
  const [{ value: currentCount }] = await db
    .select({ value: count() })
    .from(plots)
    .where(eq(plots.tenantId, tenantId));

  if (currentCount >= auth.activeTenant.maxPlots) {
    return {
      error: `Parzellenlimit des Tarifs (${auth.activeTenant.maxPlots}) erreicht. Bitte Tarif über den Plattform-Betreiber erhöhen.`,
    };
  }

  const [dup] = await db
    .select({ id: plots.id })
    .from(plots)
    .where(
      and(
        eq(plots.tenantId, tenantId),
        eq(plots.facilityId, parsed.data.facilityId),
        eq(plots.plotNumber, parsed.data.plotNumber)
      )
    )
    .limit(1);

  if (dup) {
    return {
      error: `Parzelle "${parsed.data.plotNumber}" existiert in dieser Anlage bereits.`,
    };
  }

  const cabinArea =
    parsed.data.cabinAreaSqm && parsed.data.cabinAreaSqm.length > 0
      ? Number(parsed.data.cabinAreaSqm).toFixed(2)
      : null;
  const cabinYear =
    parsed.data.cabinBuildYear && parsed.data.cabinBuildYear.length > 0
      ? Number.parseInt(parsed.data.cabinBuildYear, 10)
      : null;

  // Standard-Platzierung auf dem Lageplan basierend auf bisheriger Anzahl
  const col = currentCount % 4;
  const row = Math.floor(currentCount / 4) % 3;

  const [created] = await db
    .insert(plots)
    .values({
      tenantId,
      facilityId: parsed.data.facilityId,
      pricingZoneId: parsed.data.pricingZoneId || null,
      plotNumber: parsed.data.plotNumber,
      areaSqm: parsed.data.areaSqm.toFixed(2),
      extraAreaSqm: parsed.data.extraAreaSqm.toFixed(2),
      status: parsed.data.status,
      hasElectricity: parsed.data.hasElectricity,
      hasSeasonalWater: parsed.data.hasSeasonalWater,
      hasYearRoundWater: parsed.data.hasYearRoundWater,
      hasSepticTank: parsed.data.hasSepticTank,
      cabinAreaSqm: cabinArea,
      cabinBuildYear: Number.isNaN(cabinYear) ? null : cabinYear,
      cabinProtected: parsed.data.cabinProtected,
      mapGeometry: {
        x: 6 + col * 22,
        y: 12 + row * 28,
        w: 18,
        h: 22,
      },
      notes: parsed.data.notes || null,
    })
    .returning();

  await recordAuditLog({
    tenantId,
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    action: "create",
    entityType: "plot",
    entityId: created.id,
    summary: `Parzelle "${created.plotNumber}" (${created.areaSqm} m²) angelegt.`,
  });

  revalidatePath("/app/plots");
  revalidatePath("/app/facilities");
  return { success: `Parzelle "${created.plotNumber}" angelegt.` };
}

export async function createPlotFormAction(formData: FormData): Promise<void> {
  await createPlotAction({}, formData);
}

export async function updatePlotStatusAction(formData: FormData): Promise<void> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) return;
  if (!canAccessPermission(auth, "plots:write")) return;

  const plotId = String(formData.get("plotId") ?? "");
  const status = String(formData.get("status") ?? "");
  const validStatus = z
    .enum(["leased", "terminated", "vacant", "in_valuation", "inactive"])
    .safeParse(status);

  if (!plotId || !validStatus.success) return;

  await db
    .update(plots)
    .set({ status: validStatus.data, updatedAt: new Date() })
    .where(
      and(eq(plots.id, plotId), eq(plots.tenantId, auth.activeTenant.id))
    );

  await recordAuditLog({
    tenantId: auth.activeTenant.id,
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    action: "status_change",
    entityType: "plot",
    entityId: plotId,
    summary: `Parzellenstatus auf "${validStatus.data}" geändert.`,
  });

  revalidatePath("/app/plots");
  revalidatePath("/app/facilities");
}

export async function updatePlotMapPositionAction(params: {
  plotId: string;
  x: number;
  y: number;
  w: number;
  h: number;
}): Promise<{ ok: boolean; error?: string }> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) {
    return { ok: false, error: "Nicht angemeldet." };
  }
  if (!canAccessPermission(auth, "plots:write")) {
    return { ok: false, error: "Keine Schreibberechtigung für Lageplan." };
  }

  const clamped = {
    x: Math.max(0, Math.min(92, Math.round(params.x * 10) / 10)),
    y: Math.max(0, Math.min(92, Math.round(params.y * 10) / 10)),
    w: Math.max(6, Math.min(50, Math.round(params.w * 10) / 10)),
    h: Math.max(6, Math.min(50, Math.round(params.h * 10) / 10)),
  };

  await db
    .update(plots)
    .set({ mapGeometry: clamped, updatedAt: new Date() })
    .where(
      and(
        eq(plots.id, params.plotId),
        eq(plots.tenantId, auth.activeTenant.id)
      )
    );

  revalidatePath("/app/facilities");
  return { ok: true };
}
