import { and, asc, eq, gte, inArray, lt } from "drizzle-orm";
import { db } from "@/db";
import { calendarEvents, facilities, members } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const types = ["meeting", "assembly", "work", "reading", "fest", "other"] as const;
function parseDate(value: unknown) { if (typeof value !== "string") return null; const date = new Date(value); return Number.isNaN(date.getTime()) ? null : date; }
export async function GET(request: Request) {
  const auth = await getCurrentAuth(); if (!auth?.activeTenant || !canAccessPermission(auth, "calendar:manage")) return new Response("Nicht berechtigt", { status: 403 });
  const url = new URL(request.url); const from = parseDate(url.searchParams.get("from")) ?? new Date(new Date().getFullYear(), 0, 1); const to = parseDate(url.searchParams.get("to")) ?? new Date(new Date().getFullYear() + 1, 0, 1);
  const rows = await db.select().from(calendarEvents).where(and(eq(calendarEvents.tenantId, auth.activeTenant.id), gte(calendarEvents.startsAt, from), lt(calendarEvents.startsAt, to))).orderBy(asc(calendarEvents.startsAt));
  return Response.json(rows);
}
export async function POST(request: Request) {
  const auth = await getCurrentAuth(); if (!auth?.activeTenant || !canAccessPermission(auth, "calendar:manage")) return Response.json({ error: "Keine Berechtigung für den Vereinskalender." }, { status: 403 });
  let data: { id?: unknown; title?: unknown; description?: unknown; eventType?: unknown; startsAt?: unknown; endsAt?: unknown; location?: unknown; facilityId?: unknown; attendeeMemberIds?: unknown }; try { data = await request.json() as typeof data; } catch { return Response.json({ error: "Ungültige Eingabe." }, { status: 400 }); }
  const startsAt = parseDate(data.startsAt); const endsAt = data.endsAt ? parseDate(data.endsAt) : null;
  if (typeof data.title !== "string" || data.title.trim().length < 2 || data.title.length > 180 || !startsAt || (data.endsAt && !endsAt) || (endsAt && endsAt <= startsAt) || !types.includes(data.eventType as typeof types[number]) || (data.description && (typeof data.description !== "string" || data.description.length > 4000)) || (data.location && (typeof data.location !== "string" || data.location.length > 250))) return Response.json({ error: "Titel, Art, Datum und optionale Angaben prüfen." }, { status: 400 });
  const tenantId = auth.activeTenant.id; const attendees = Array.isArray(data.attendeeMemberIds) ? [...new Set(data.attendeeMemberIds.filter((id): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id)))].slice(0, 500) : [];
  if (attendees.length) { const found = await db.select({ id: members.id }).from(members).where(and(eq(members.tenantId, tenantId), inArray(members.id, attendees))); if (found.length !== attendees.length) return Response.json({ error: "Teilnehmerliste enthält Mitglieder eines anderen Vereins." }, { status: 400 }); }
  const facilityId = typeof data.facilityId === "string" && data.facilityId ? data.facilityId : null;
  if (facilityId && !/^[0-9a-f-]{36}$/i.test(facilityId)) return Response.json({ error: "Anlage auswählen." }, { status: 400 });
  if (facilityId && !(await db.select({ id: facilities.id }).from(facilities).where(and(eq(facilities.id, facilityId), eq(facilities.tenantId, tenantId))).limit(1))[0]) return Response.json({ error: "Anlage gehört nicht zu diesem Verein." }, { status: 400 });
  const values = { title: data.title.trim(), description: typeof data.description === "string" ? data.description : null, eventType: data.eventType as typeof types[number], startsAt, endsAt, location: typeof data.location === "string" ? data.location : null, facilityId, attendeeMemberIds: attendees, updatedAt: new Date() };
  const row = typeof data.id === "string" && /^[0-9a-f-]{36}$/i.test(data.id) ? (await db.update(calendarEvents).set(values).where(and(eq(calendarEvents.id, data.id), eq(calendarEvents.tenantId, tenantId))).returning())[0] : (await db.insert(calendarEvents).values({ ...values, tenantId, createdByUserId: auth.user.id }).returning())[0];
  if (!row) return Response.json({ error: "Termin nicht gefunden." }, { status: 404 });
  await recordAuditLog({ tenantId, actorUserId: auth.user.id, actorEmail: auth.user.email, action: data.id ? "update" : "create", entityType: "calendar_event", entityId: row.id, summary: `Kalendertermin „${row.title}“ gespeichert.` });
  return Response.json(row);
}
export async function DELETE(request: Request) {
  const auth = await getCurrentAuth(); if (!auth?.activeTenant || !canAccessPermission(auth, "calendar:manage")) return new Response("Nicht berechtigt", { status: 403 });
  const id = new URL(request.url).searchParams.get("id") ?? ""; if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Termin nicht gefunden", { status: 404 }); const [row] = await db.delete(calendarEvents).where(and(eq(calendarEvents.id, id), eq(calendarEvents.tenantId, auth.activeTenant.id))).returning({ id: calendarEvents.id, title: calendarEvents.title });
  if (!row) return new Response("Termin nicht gefunden", { status: 404 });
  await recordAuditLog({ tenantId: auth.activeTenant.id, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "delete", entityType: "calendar_event", entityId: row.id, summary: `Kalendertermin „${row.title}“ gelöscht.` }); return Response.json({ ok: true });
}
