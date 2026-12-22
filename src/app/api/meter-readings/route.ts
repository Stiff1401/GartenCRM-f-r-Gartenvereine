import { randomUUID } from "node:crypto";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { meterReadings, meters } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { createS3Client } from "@/lib/infra";
import { recordAuditLog } from "@/lib/audit";

const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function validImageBytes(type: string, bytes: Uint8Array): boolean {
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (type === "image/webp") return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return false;
}

export async function POST(request: Request) {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "meters:write")) {
    return Response.json({ error: "Keine Berechtigung für Zählerablesungen." }, { status: 403 });
  }

  const form = await request.formData();
  const meterId = String(form.get("meterId") ?? "");
  const clientRequestId = String(form.get("clientRequestId") ?? "");
  const readingDate = String(form.get("readingDate") ?? "");
  const rawValue = Number(form.get("value"));
  const readingType = String(form.get("readingType") ?? "annual");
  const note = String(form.get("note") ?? "").trim();
  if (!meterId || !/^[0-9a-f-]{36}$/i.test(clientRequestId) || !/^\d{4}-\d{2}-\d{2}$/.test(readingDate) || !Number.isFinite(rawValue) || rawValue < 0 || !["annual", "interim", "replacement_out", "replacement_in", "estimated"].includes(readingType)) {
    return Response.json({ error: "Ungültige Ablesedaten." }, { status: 400 });
  }

  const tenantId = auth.activeTenant.id;
  const [meter] = await db.select().from(meters).where(and(eq(meters.id, meterId), eq(meters.tenantId, tenantId))).limit(1);
  if (!meter) return Response.json({ error: "Zähler gehört nicht zu diesem Verein." }, { status: 404 });
  const photoEntry = form.get("photo");
  let photoBytes: Uint8Array | null = null;
  if (photoEntry instanceof File && photoEntry.size > 0) {
    if (photoEntry.size > MAX_PHOTO_BYTES || !PHOTO_TYPES.has(photoEntry.type)) {
      return Response.json({ error: "Foto muss JPG, PNG oder WebP sein und darf höchstens 8 MB groß sein." }, { status: 400 });
    }
    photoBytes = new Uint8Array(await photoEntry.arrayBuffer());
    if (!validImageBytes(photoEntry.type, photoBytes)) return Response.json({ error: "Die Bilddatei ist ungültig." }, { status: 400 });
  }

  let [reading] = await db.select().from(meterReadings).where(and(eq(meterReadings.tenantId, tenantId), eq(meterReadings.clientRequestId, clientRequestId))).limit(1);
  let created = false;
  if (reading && reading.meterId !== meter.id) return Response.json({ error: "Synchronisations-ID wurde bereits für einen anderen Zähler verwendet." }, { status: 409 });
  if (!reading) {
    const [previous] = await db.select().from(meterReadings).where(and(eq(meterReadings.tenantId, tenantId), eq(meterReadings.meterId, meter.id))).orderBy(desc(meterReadings.readingDate), desc(meterReadings.createdAt)).limit(1);
    if (previous && (readingDate < previous.readingDate || (rawValue < Number(previous.value) && readingType !== "replacement_in"))) {
      return Response.json({ error: "Stand oder Datum liegt vor der letzten Ablesung." }, { status: 409 });
    }
    [reading] = await db.insert(meterReadings).values({ tenantId, meterId: meter.id, clientRequestId, readingDate, value: rawValue.toFixed(4), readingType: readingType as typeof meterReadings.$inferInsert.readingType, note: note || null, recordedByUserId: auth.user.id }).returning();
    created = true;
  }

  if (photoEntry instanceof File && photoEntry.size > 0 && photoBytes) {
    if (!reading.photoUrl) {
      const extension = photoEntry.type === "image/jpeg" ? "jpg" : photoEntry.type === "image/png" ? "png" : "webp";
      const key = `${tenantId}/meter-readings/${reading.id}/${randomUUID()}.${extension}`;
      await createS3Client().send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET ?? "garten-crm", Key: key, Body: photoBytes, ContentType: photoEntry.type, ServerSideEncryption: "AES256" }));
      [reading] = await db.update(meterReadings).set({ photoUrl: key }).where(and(eq(meterReadings.id, reading.id), eq(meterReadings.tenantId, tenantId))).returning();
    }
  }

  if (created) {
    await recordAuditLog({ tenantId, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "create", entityType: "meter_reading", entityId: reading.id, summary: `Zählerstand ${meter.meterNumber}: ${rawValue} ${meter.unit}.` });
  }
  return Response.json({ ok: true, readingId: reading.id, photoUrl: reading.photoUrl ? `/api/meter-readings?id=${reading.id}` : null });
}

export async function GET(request: Request) {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "meters:read")) return new Response("Nicht angemeldet", { status: 403 });
  const url = new URL(request.url);
  const readingId = url.searchParams.get("id");
  if (!readingId) return new Response("Ablesung fehlt", { status: 400 });
  const [reading] = await db.select().from(meterReadings).where(and(eq(meterReadings.id, readingId), eq(meterReadings.tenantId, auth.activeTenant.id))).limit(1);
  if (!reading?.photoUrl) return new Response("Foto nicht gefunden", { status: 404 });
  const object = await createS3Client().send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET ?? "garten-crm", Key: reading.photoUrl }));
  if (!object.Body) return new Response("Foto nicht gefunden", { status: 404 });
  const bytes = await object.Body.transformToByteArray();
  return new Response(new Blob([Buffer.from(bytes)]), { headers: { "Content-Type": object.ContentType ?? "application/octet-stream", "Content-Length": String(bytes.byteLength), "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
