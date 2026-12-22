import { createHash, randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { creditNotes, invoices, members, paymentAllocations, returnDebitCases, tenantSettings } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { createS3Client } from "@/lib/infra";
import { createCreditNotePdf } from "@/lib/finance-pdf";
import { recordAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "billing:write")) return Response.json({ error: "Keine Berechtigung für Gutschriften." }, { status: 403 });
  let data: { invoiceId?: unknown; amountCents?: unknown; reason?: unknown };
  try { data = await request.json() as typeof data; } catch { return Response.json({ error: "Ungültige Anfrage." }, { status: 400 }); }
  if (typeof data.invoiceId !== "string" || !/^[0-9a-f-]{36}$/i.test(data.invoiceId) || !Number.isSafeInteger(data.amountCents) || Number(data.amountCents) <= 0 || typeof data.reason !== "string" || data.reason.trim().length < 3 || data.reason.length > 500) return Response.json({ error: "Rechnung, positiver Gutschriftbetrag und Begründung prüfen." }, { status: 400 });
  const tenantId = auth.activeTenant.id; const [invoice] = await db.select().from(invoices).where(and(eq(invoices.id, data.invoiceId), eq(invoices.tenantId, tenantId))).limit(1);
  if (!invoice || !["issued", "partially_paid", "paid"].includes(invoice.status)) return Response.json({ error: "Nur festgeschriebene Rechnungen können gutgeschrieben werden." }, { status: 409 });
  const [memberRows, settingsRows, credits, payments, returnFees] = await Promise.all([
    db.select().from(members).where(and(eq(members.id, invoice.memberId), eq(members.tenantId, tenantId))).limit(1),
    db.select().from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1),
    db.select({ amount: sql<number>`coalesce(sum(${creditNotes.amountCents}), 0)` }).from(creditNotes).where(and(eq(creditNotes.invoiceId, invoice.id), eq(creditNotes.tenantId, tenantId))),
    db.select({ amount: sql<number>`coalesce(sum(${paymentAllocations.amountCents}), 0)` }).from(paymentAllocations).where(and(eq(paymentAllocations.invoiceId, invoice.id), eq(paymentAllocations.tenantId, tenantId))),
    db.select({ amount: sql<number>`coalesce(sum(${returnDebitCases.feeCents}), 0)` }).from(returnDebitCases).where(and(eq(returnDebitCases.invoiceId, invoice.id), eq(returnDebitCases.tenantId, tenantId))),
  ]);
  const member = memberRows[0]; const settings = settingsRows[0]; if (!member) return Response.json({ error: "Rechnungsempfänger wurde nicht gefunden." }, { status: 404 });
  const amountCents = Number(data.amountCents); if (amountCents > invoice.totalAmountCents - Number(credits[0]?.amount ?? 0)) return Response.json({ error: "Die Gutschriften würden den ursprünglichen Rechnungsbetrag überschreiten." }, { status: 409 });
  const number = `GS-${new Date().getFullYear()}-${randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase()}`; const issueDate = new Date().toISOString().slice(0, 10); const reason = data.reason.trim();
  const pdf = await createCreditNotePdf({ number, issueDate, sourceInvoice: invoice.invoiceNumber, reason, issuer: { name: settings?.legalName ?? auth.activeTenant.name, street: settings?.street, postalCode: settings?.postalCode, city: settings?.city }, recipient: { name: `${member.firstName} ${member.lastName}`, street: member.street, postalCode: member.postalCode, city: member.city }, amountCents });
  const hashSha256 = createHash("sha256").update(pdf).digest("hex"); const pdfObjectKey = `${tenantId}/finance/credit-notes/${invoice.id}/${randomUUID()}.pdf`;
  await createS3Client().send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET ?? "garten-crm", Key: pdfObjectKey, Body: pdf, ContentType: "application/pdf", ServerSideEncryption: "AES256" }));
  const [created] = await db.insert(creditNotes).values({ tenantId, invoiceId: invoice.id, creditNoteNumber: number, issueDate, reason, amountCents, pdfObjectKey, hashSha256, createdByUserId: auth.user.id }).returning({ id: creditNotes.id });
  const adjusted = Number(payments[0]?.amount ?? 0) + Number(credits[0]?.amount ?? 0) + amountCents;
  const receivableCents = invoice.totalAmountCents + Number(returnFees[0]?.amount ?? 0);
  await db.update(invoices).set({ status: adjusted >= receivableCents ? "paid" : adjusted > 0 ? "partially_paid" : "issued" }).where(and(eq(invoices.id, invoice.id), eq(invoices.tenantId, tenantId)));
  await recordAuditLog({ tenantId, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "create", entityType: "credit_note", entityId: created.id, summary: `Gutschrift ${number} zu Rechnung ${invoice.invoiceNumber} über ${(amountCents / 100).toFixed(2)} EUR festgeschrieben; PDF SHA-256 ${hashSha256.slice(0, 12)}….` });
  return Response.json({ ok: true, id: created.id, number });
}
