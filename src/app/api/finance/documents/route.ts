import { GetObjectCommand } from "@aws-sdk/client-s3";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { creditNotes, donationReceipts, invoices } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { createS3Client } from "@/lib/infra";

export async function GET(request: Request) {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || (!canAccessPermission(auth, "billing:read") && !canAccessPermission(auth, "finance.ledger:read"))) return new Response("Nicht berechtigt", { status: 403 });
  const url = new URL(request.url); const id = url.searchParams.get("id") ?? ""; const kind = url.searchParams.get("type") ?? "invoice";
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["invoice", "credit-note", "donation"].includes(kind)) return new Response("Dokument nicht gefunden", { status: 404 });
  const tenantId = auth.activeTenant.id;
  const key = kind === "invoice"
    ? (await db.select({ key: invoices.originalPdfObjectKey }).from(invoices).where(and(eq(invoices.id, id), eq(invoices.tenantId, tenantId))).limit(1))[0]?.key
    : kind === "credit-note"
      ? (await db.select({ key: creditNotes.pdfObjectKey }).from(creditNotes).where(and(eq(creditNotes.id, id), eq(creditNotes.tenantId, tenantId))).limit(1))[0]?.key
      : (await db.select({ key: donationReceipts.pdfObjectKey }).from(donationReceipts).where(and(eq(donationReceipts.id, id), eq(donationReceipts.tenantId, tenantId))).limit(1))[0]?.key;
  if (!key) return new Response("Archiviertes Dokument nicht gefunden", { status: 404 });
  const object = await createS3Client().send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET ?? "garten-crm", Key: key }));
  if (!object.Body) return new Response("Archiviertes Dokument nicht gefunden", { status: 404 });
  const bytes = await object.Body.transformToByteArray();
  return new Response(new Blob([Buffer.from(bytes)]), { headers: { "Content-Type": "application/pdf", "Content-Length": String(bytes.byteLength), "Content-Disposition": `inline; filename="${kind === "invoice" ? "rechnung" : "gutschrift"}.pdf"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
