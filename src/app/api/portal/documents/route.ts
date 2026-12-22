import { createHash } from "node:crypto";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { creditNotes, documents, donationReceipts, invoices, leaseParties, leases } from "@/db/schema";
import { getCurrentAuth } from "@/lib/auth";
import { getCurrentPortalMember } from "@/lib/member-portal";
import { createS3Client } from "@/lib/infra";

const bucket = () => process.env.S3_BUCKET ?? "garten-crm";
export async function GET(request: Request) {
  const auth = await getCurrentAuth(); if (!auth) return new Response("Nicht angemeldet", { status: 401 }); const member = await getCurrentPortalMember(auth); if (!member || !auth.activeTenant) return new Response("Kein verknüpfter Vereinszugang", { status: 403 });
  const url = new URL(request.url); const id = url.searchParams.get("id") ?? ""; const type = url.searchParams.get("type") ?? "document"; if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Datei nicht gefunden", { status: 404 });
  let objectKey: string | null = null; let hash = ""; let fileName = "Datei.pdf"; let contentType = "application/pdf";
  if (type === "document") {
    const [doc] = await db.select().from(documents).where(and(eq(documents.id, id), eq(documents.tenantId, auth.activeTenant.id))).limit(1); if (!doc) return new Response("Datei nicht gefunden", { status: 404 });
    let allowed = doc.visibility === "shared" || doc.memberId === member.id;
    if (!allowed && doc.plotId) { const parties = await db.select({ leaseId: leaseParties.leaseId }).from(leaseParties).where(and(eq(leaseParties.tenantId, auth.activeTenant.id), eq(leaseParties.memberId, member.id))); const active = parties.length ? await db.select({ plotId: leases.plotId }).from(leases).where(and(eq(leases.tenantId, auth.activeTenant.id), eq(leases.status, "active"), eq(leases.plotId, doc.plotId), inArray(leases.id, parties.map((row) => row.leaseId)))) : []; allowed = active.length > 0; }
    if (!allowed) return new Response("Datei nicht gefunden", { status: 404 }); objectKey = doc.objectKey; hash = doc.hashSha256; fileName = doc.fileName; contentType = doc.contentType;
  } else if (type === "invoice") {
    const [invoice] = await db.select().from(invoices).where(and(eq(invoices.id, id), eq(invoices.tenantId, auth.activeTenant.id), eq(invoices.memberId, member.id))).limit(1); if (!invoice?.originalPdfObjectKey) return new Response("Rechnungsdatei nicht gefunden", { status: 404 }); objectKey = invoice.originalPdfObjectKey; hash = invoice.hashSha256 ?? ""; fileName = `${invoice.invoiceNumber}.pdf`;
  } else if (type === "credit-note") {
    const [credit] = await db.select().from(creditNotes).where(and(eq(creditNotes.id, id), eq(creditNotes.tenantId, auth.activeTenant.id))).limit(1); if (!credit) return new Response("Gutschrift nicht gefunden", { status: 404 }); const [invoice] = await db.select({ id: invoices.id }).from(invoices).where(and(eq(invoices.id, credit.invoiceId), eq(invoices.tenantId, auth.activeTenant.id), eq(invoices.memberId, member.id))).limit(1); if (!invoice) return new Response("Gutschrift nicht gefunden", { status: 404 }); objectKey = credit.pdfObjectKey; hash = credit.hashSha256; fileName = `${credit.creditNoteNumber}.pdf`;
  } else if (type === "donation") {
    const [receipt] = await db.select().from(donationReceipts).where(and(eq(donationReceipts.id, id), eq(donationReceipts.tenantId, auth.activeTenant.id), eq(donationReceipts.memberId, member.id))).limit(1); if (!receipt?.pdfObjectKey || receipt.status !== "issued") return new Response("Spendenbeleg nicht gefunden", { status: 404 }); objectKey = receipt.pdfObjectKey; hash = receipt.hashSha256 ?? ""; fileName = `SP-${receipt.receiptNumber}.pdf`;
  } else return new Response("Datei nicht gefunden", { status: 404 });
  if (!objectKey) return new Response("Datei nicht gefunden", { status: 404 }); const object = await createS3Client().send(new GetObjectCommand({ Bucket: bucket(), Key: objectKey })); if (!object.Body) return new Response("Datei nicht gefunden", { status: 404 }); const bytes = await object.Body.transformToByteArray(); if (hash && createHash("sha256").update(bytes).digest("hex") !== hash) return new Response("Dateiintegrität konnte nicht bestätigt werden", { status: 409 });
  return new Response(new Blob([Buffer.from(bytes)]), { headers: { "Content-Type": contentType, "Content-Length": String(bytes.byteLength), "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
