import { randomUUID } from "node:crypto";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { leaseParties, leases, meterReadings, meters } from "@/db/schema";
import { getCurrentAuth } from "@/lib/auth";
import { getCurrentPortalMember } from "@/lib/member-portal";
import { createS3Client } from "@/lib/infra";
import { recordAuditLog } from "@/lib/audit";

const bucket = () => process.env.S3_BUCKET ?? "garten-crm"; const photoTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
function validImage(type: string, bytes: Uint8Array) { return type === "image/jpeg" ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 : type === "image/png" ? bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71 : type === "image/webp" ? String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP" : false; }
async function ownedPlotIds(tenantId: string, memberId: string) { const parties = await db.select({ leaseId: leaseParties.leaseId }).from(leaseParties).where(and(eq(leaseParties.tenantId, tenantId), eq(leaseParties.memberId, memberId))); if (!parties.length) return []; const active = await db.select({ plotId: leases.plotId }).from(leases).where(and(eq(leases.tenantId, tenantId), eq(leases.status, "active"), inArray(leases.id, parties.map(row => row.leaseId)))); return [...new Set(active.map(row => row.plotId))]; }
export async function POST(request: Request) {
  const auth = await getCurrentAuth(); if (!auth) return new Response("Nicht angemeldet", { status: 401 }); const member = await getCurrentPortalMember(auth); if (!member || !auth.activeTenant) return new Response("Kein verknüpfter Vereinszugang", { status: 403 });
  const form = await request.formData(); const meterId = String(form.get("meterId") ?? ""); const readingDate = String(form.get("readingDate") ?? ""); const value = Number(form.get("value")); const note = String(form.get("note") ?? "").trim(); const file = form.get("photo");
  if (!/^[0-9a-f-]{36}$/i.test(meterId) || !/^\d{4}-\d{2}-\d{2}$/.test(readingDate) || !Number.isFinite(value) || value < 0 || value > 999999999 || note.length > 300) return Response.json({ error: "Zähler, Datum, Stand oder Notiz prüfen." }, { status: 400 });
  const date = new Date(`${readingDate}T00:00:00Z`); if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== readingDate || readingDate > new Date().toISOString().slice(0, 10)) return Response.json({ error: "Das Ablesedatum ist ungültig oder liegt in der Zukunft." }, { status: 400 });
  const plots = await ownedPlotIds(auth.activeTenant.id, member.id); const [meter] = await db.select().from(meters).where(and(eq(meters.id, meterId), eq(meters.tenantId, auth.activeTenant.id), eq(meters.status, "active"))).limit(1);
  if (!meter || !meter.plotId || !plots.includes(meter.plotId)) return Response.json({ error: "Dieser aktive Zähler gehört nicht zu einer eigenen Parzelle." }, { status: 404 });
  let photoBytes: Uint8Array | null = null;
  if (file instanceof File && file.size > 0) { if (file.size > 8 * 1024 * 1024 || !photoTypes.has(file.type)) return Response.json({ error: "Zählerfoto muss JPG, PNG oder WebP sein und darf höchstens 8 MB groß sein." }, { status: 400 }); photoBytes = new Uint8Array(await file.arrayBuffer()); if (!validImage(file.type, photoBytes)) return Response.json({ error: "Dateiinhalt ist kein gültiges Bild." }, { status: 400 }); }
  const [previous] = await db.select().from(meterReadings).where(and(eq(meterReadings.tenantId, auth.activeTenant.id), eq(meterReadings.meterId, meter.id))).orderBy(desc(meterReadings.readingDate), desc(meterReadings.createdAt)).limit(1);
  if (previous && (readingDate < previous.readingDate || value < Number(previous.value))) return Response.json({ error: "Stand oder Datum liegt vor der letzten gespeicherten Ablesung." }, { status: 409 });
  const existing = await db.select({ id: meterReadings.id }).from(meterReadings).where(and(eq(meterReadings.tenantId, auth.activeTenant.id), eq(meterReadings.meterId, meter.id), eq(meterReadings.readingDate, readingDate))).limit(1);
  if (existing.length) return Response.json({ error: "Für diesen Zähler und dieses Datum gibt es bereits eine Ablesung." }, { status: 409 });
  const [reading] = await db.insert(meterReadings).values({ tenantId: auth.activeTenant.id, meterId: meter.id, clientRequestId: randomUUID(), readingDate, value: value.toFixed(4), readingType: "annual", note: note ? `Mitgliederportal: ${note}` : "Vom Mitglied im Portal gemeldet", recordedByUserId: auth.user.id }).returning();
  if (file instanceof File && file.size > 0 && photoBytes) { const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp"; const objectKey = `${auth.activeTenant.id}/meter-readings/${reading.id}/${randomUUID()}.${extension}`; await createS3Client().send(new PutObjectCommand({ Bucket: bucket(), Key: objectKey, Body: photoBytes, ContentType: file.type, ServerSideEncryption: "AES256" })); await db.update(meterReadings).set({ photoUrl: objectKey }).where(eq(meterReadings.id, reading.id)); }
  await recordAuditLog({ tenantId: auth.activeTenant.id, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "create", entityType: "meter_reading", entityId: reading.id, summary: `Zählerstand im Mitgliederportal für Zähler ${meter.meterNumber} gemeldet.` });
  return Response.json({ ok: true, id: reading.id });
}
export async function GET(request: Request) {
  const auth = await getCurrentAuth(); if (!auth) return new Response("Nicht angemeldet", { status: 401 }); const member = await getCurrentPortalMember(auth); if (!member || !auth.activeTenant) return new Response("Kein verknüpfter Vereinszugang", { status: 403 });
  const id = new URL(request.url).searchParams.get("id") ?? ""; if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Foto nicht gefunden", { status: 404 });
  const [reading] = await db.select({ photoUrl: meterReadings.photoUrl, meterId: meterReadings.meterId }).from(meterReadings).where(and(eq(meterReadings.id, id), eq(meterReadings.tenantId, auth.activeTenant.id))).limit(1); if (!reading?.photoUrl) return new Response("Foto nicht gefunden", { status: 404 });
  const plots = await ownedPlotIds(auth.activeTenant.id, member.id); const [meter] = await db.select({ plotId: meters.plotId }).from(meters).where(and(eq(meters.id, reading.meterId), eq(meters.tenantId, auth.activeTenant.id))).limit(1); if (!meter?.plotId || !plots.includes(meter.plotId)) return new Response("Foto nicht gefunden", { status: 404 });
  const object = await createS3Client().send(new GetObjectCommand({ Bucket: bucket(), Key: reading.photoUrl })); if (!object.Body) return new Response("Foto nicht gefunden", { status: 404 }); const bytes = await object.Body.transformToByteArray();
  return new Response(new Blob([Buffer.from(bytes)]), { headers: { "Content-Type": object.ContentType ?? "application/octet-stream", "Content-Length": String(bytes.byteLength), "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
