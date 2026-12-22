import { createHash, randomUUID } from "node:crypto";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { ledgerTransactions } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { createS3Client } from "@/lib/infra";
import { recordAuditLog } from "@/lib/audit";

const MAX_BYTES = 8 * 1024 * 1024;
const TYPES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

function validBytes(type: string, bytes: Uint8Array) {
  if (type === "application/pdf") return String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-";
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (type === "image/webp") return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return false;
}

export async function POST(request: Request) {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "finance.ledger:write")) return Response.json({ error: "Keine Berechtigung für Beleg-Uploads." }, { status: 403 });
  const form = await request.formData();
  const id = String(form.get("transactionId") ?? "");
  const file = form.get("file");
  if (!/^[0-9a-f-]{36}$/i.test(id) || !(file instanceof File) || file.size < 1 || file.size > MAX_BYTES || !TYPES.has(file.type)) return Response.json({ error: "Bitte PDF, JPG, PNG oder WebP bis 8 MB auswählen." }, { status: 400 });
  const tenantId = auth.activeTenant.id;
  const [tx] = await db.select().from(ledgerTransactions).where(and(eq(ledgerTransactions.id, id), eq(ledgerTransactions.tenantId, tenantId))).limit(1);
  if (!tx) return Response.json({ error: "Buchung nicht gefunden." }, { status: 404 });
  if (tx.isLocked) return Response.json({ error: "Der Beleg einer festgeschriebenen Buchung kann nicht ersetzt werden." }, { status: 409 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!validBytes(file.type, bytes)) return Response.json({ error: "Dateiinhalt passt nicht zum Dateiformat." }, { status: 400 });
  const receiptHashSha256 = createHash("sha256").update(bytes).digest("hex");
  const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
  const key = `${tenantId}/finance/receipts/${id}/${randomUUID()}.${ext}`;
  await createS3Client().send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET ?? "garten-crm", Key: key, Body: bytes, ContentType: file.type, ServerSideEncryption: "AES256" }));
  const [updated] = await db.update(ledgerTransactions).set({ receiptObjectKey: key, receiptHashSha256 }).where(and(eq(ledgerTransactions.id, id), eq(ledgerTransactions.tenantId, tenantId), eq(ledgerTransactions.isLocked, false))).returning({ id: ledgerTransactions.id });
  if (!updated) return Response.json({ error: "Buchung wurde während des Uploads festgeschrieben." }, { status: 409 });
  await recordAuditLog({ tenantId, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "update", entityType: "ledger_transaction", entityId: id, summary: "Belegdatei zu einer Buchung hochgeladen." });
  return Response.json({ ok: true });
}

export async function GET(request: Request) {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "finance.ledger:read")) return new Response("Nicht berechtigt", { status: 403 });
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const [tx] = await db.select().from(ledgerTransactions).where(and(eq(ledgerTransactions.id, id), eq(ledgerTransactions.tenantId, auth.activeTenant.id))).limit(1);
  if (!tx?.receiptObjectKey) return new Response("Beleg nicht gefunden", { status: 404 });
  const object = await createS3Client().send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET ?? "garten-crm", Key: tx.receiptObjectKey }));
  if (!object.Body) return new Response("Beleg nicht gefunden", { status: 404 });
  const bytes = await object.Body.transformToByteArray();
  if (tx.receiptHashSha256 && createHash("sha256").update(bytes).digest("hex") !== tx.receiptHashSha256) return new Response("Belegintegrität konnte nicht bestätigt werden", { status: 409 });
  return new Response(new Blob([Buffer.from(bytes)]), { headers: { "Content-Type": object.ContentType ?? "application/octet-stream", "Content-Length": String(bytes.byteLength), "Content-Disposition": "inline", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
