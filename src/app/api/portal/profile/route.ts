import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { members } from "@/db/schema";
import { getCurrentAuth } from "@/lib/auth";
import { getCurrentPortalMember } from "@/lib/member-portal";
import { recordAuditLog } from "@/lib/audit";

const profileSchema = z.object({ street: z.string().trim().max(180), postalCode: z.string().trim().max(16), city: z.string().trim().max(120), phone: z.string().trim().max(80), preferredDispatch: z.enum(["email", "post"]) });
export async function PATCH(request: Request) {
  const auth = await getCurrentAuth(); if (!auth) return new Response("Nicht angemeldet", { status: 401 }); const member = await getCurrentPortalMember(auth); if (!member || !auth.activeTenant) return new Response("Kein verknüpfter Vereinszugang", { status: 403 });
  let raw: unknown; try { raw = await request.json(); } catch { return Response.json({ error: "Ungültige Eingabe." }, { status: 400 }); }
  const parsed = profileSchema.safeParse(raw); if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Kontaktdaten prüfen." }, { status: 400 });
  await db.update(members).set({ street: parsed.data.street || null, postalCode: parsed.data.postalCode || null, city: parsed.data.city || null, phone: parsed.data.phone || null, preferredDispatch: parsed.data.preferredDispatch, updatedAt: new Date() }).where(and(eq(members.id, member.id), eq(members.tenantId, auth.activeTenant.id), eq(members.userId, auth.user.id)));
  await recordAuditLog({ tenantId: auth.activeTenant.id, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "update", entityType: "member_portal_profile", entityId: member.id, summary: `Mitglied ${member.memberNumber ?? member.id} hat Anschrift, Telefon oder Versandpräferenz aktualisiert.` });
  return Response.json({ ok: true });
}
