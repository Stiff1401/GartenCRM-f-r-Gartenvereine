import { createHash, randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { donationReceipts, tenantSettings } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { createS3Client } from "@/lib/infra";
import { createDonationCertificatePdf } from "@/lib/finance-pdf";
import { recordAuditLog } from "@/lib/audit";

const bucket = () => process.env.S3_BUCKET ?? "garten-crm";
function printableDate(value: string) { const date = new Date(`${value}T00:00:00Z`); return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("de-DE", { timeZone: "UTC" }); }
function validateSettings(settings: typeof tenantSettings.$inferSelect | undefined) {
  if (!settings?.legalName || !settings.street || !settings.postalCode || !settings.city || !settings.exemptionNoticeAuthority || !settings.taxNumber || !settings.exemptionNoticeDate || !settings.exemptionNoticePurpose) return "Vereinsanschrift, Finanzamt, Steuernummer, Datum und steuerbegünstigter Zweck des Freistellungsbescheids müssen vollständig hinterlegt sein.";
  const cutoff = new Date(); cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 5);
  const noticeDate = new Date(`${settings.exemptionNoticeDate}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(settings.exemptionNoticeDate) || Number.isNaN(noticeDate.getTime()) || noticeDate.toISOString().slice(0, 10) !== settings.exemptionNoticeDate || settings.exemptionNoticeDate < cutoff.toISOString().slice(0, 10) || noticeDate > new Date(`${new Date().toISOString().slice(0, 10)}T23:59:59Z`)) return "Der hinterlegte Freistellungsbescheid ist älter als fünf Jahre oder hat ein ungültiges Datum.";
  return null;
}
function validateReceipt(receipt: typeof donationReceipts.$inferSelect) {
  if (receipt.donationType === "in_kind" && !receipt.valuationBasis?.trim()) return "Für eine Sachzuwendung muss die Bewertungsgrundlage dokumentiert sein.";
  if (receipt.donationType === "expense_waiver" && !receipt.waiverConfirmed) return "Der Aufwendungsersatzanspruch und sein Verzicht müssen vor Ausstellung geprüft und bestätigt sein.";
  return null;
}
function pdfFor(receipt: typeof donationReceipts.$inferSelect, settings: NonNullable<Awaited<ReturnType<typeof getSettings>>>) {
  return createDonationCertificatePdf({ number: `SP-${receipt.receiptNumber}`, issueDate: printableDate(new Date().toISOString().slice(0, 10)), receivedAt: printableDate(receipt.receivedAt), donor: { name: receipt.donorName, street: receipt.donorAddress }, issuer: { name: settings.legalName!, street: settings.street, postalCode: settings.postalCode, city: settings.city }, authority: settings.exemptionNoticeAuthority!, taxNumber: settings.taxNumber!, exemptionDate: printableDate(settings.exemptionNoticeDate!), exemptPurpose: settings.exemptionNoticePurpose!, donationPurpose: receipt.purpose, amountCents: receipt.amountCents, donationType: receipt.donationType, valuationBasis: receipt.valuationBasis });
}
async function getSettings(tenantId: string) { return (await db.select().from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1))[0]; }
function validId(value: string | null): value is string { return Boolean(value && /^[0-9a-f-]{36}$/i.test(value)); }

export async function GET(request: Request) {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "finance.ledger:read")) return new Response("Nicht berechtigt", { status: 403 });
  const id = new URL(request.url).searchParams.get("id"); if (!validId(id)) return new Response("Entwurf nicht gefunden", { status: 404 });
  const [receipt] = await db.select().from(donationReceipts).where(and(eq(donationReceipts.id, id), eq(donationReceipts.tenantId, auth.activeTenant.id))).limit(1);
  if (!receipt || receipt.status !== "draft") return new Response("Nur Spendenbeleg-Entwürfe können neu erzeugt werden", { status: 409 });
  const settings = await getSettings(auth.activeTenant.id); const configurationError = validateSettings(settings); const receiptError = validateReceipt(receipt);
  if (configurationError || receiptError) return new Response(configurationError ?? receiptError, { status: 409 });
  const pdf = await pdfFor(receipt, settings!);
  return new Response(new Blob([Buffer.from(pdf)]), { headers: { "Content-Type": "application/pdf", "Content-Length": String(pdf.byteLength), "Content-Disposition": `attachment; filename="SP-${receipt.receiptNumber}-Unterschrift.pdf"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}

export async function POST(request: Request) {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "finance.ledger:write")) return Response.json({ error: "Keine Berechtigung zum Festschreiben von Spendenbestätigungen." }, { status: 403 });
  const form = await request.formData(); const id = String(form.get("receiptId") ?? ""); const file = form.get("file");
  if (!validId(id) || !(file instanceof File) || file.type !== "application/pdf" || file.size < 10 || file.size > 8 * 1024 * 1024) return Response.json({ error: "Bitte die unterschriebene PDF-Datei bis 8 MB auswählen." }, { status: 400 });
  const tenantId = auth.activeTenant.id; const [receipt] = await db.select().from(donationReceipts).where(and(eq(donationReceipts.id, id), eq(donationReceipts.tenantId, tenantId))).limit(1);
  if (!receipt || receipt.status !== "draft") return Response.json({ error: "Der Spendenbeleg ist nicht mehr als Entwurf verfügbar." }, { status: 409 });
  const [settings] = await db.select().from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1); const configurationError = validateSettings(settings); const receiptError = validateReceipt(receipt);
  if (configurationError || receiptError) return Response.json({ error: configurationError ?? receiptError }, { status: 409 });
  const bytes = new Uint8Array(await file.arrayBuffer()); if (String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") return Response.json({ error: "Dateiinhalt ist kein gültiges PDF." }, { status: 400 });
  const hashSha256 = createHash("sha256").update(bytes).digest("hex"); const pdfObjectKey = `${tenantId}/finance/donation-certificates/${id}/${randomUUID()}.pdf`;
  await createS3Client().send(new PutObjectCommand({ Bucket: bucket(), Key: pdfObjectKey, Body: bytes, ContentType: "application/pdf", ServerSideEncryption: "AES256" }));
  const [updated] = await db.update(donationReceipts).set({ status: "issued", issuedAt: new Date(), pdfObjectKey, hashSha256 }).where(and(eq(donationReceipts.id, id), eq(donationReceipts.tenantId, tenantId), eq(donationReceipts.status, "draft"))).returning({ id: donationReceipts.id });
  if (!updated) return Response.json({ error: "Der Entwurf wurde während des Uploads geändert. Die Datei wurde nicht festgeschrieben." }, { status: 409 });
  await recordAuditLog({ tenantId, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "status_change", entityType: "donation_receipt", entityId: id, summary: `Zuwendungsbestätigung SP-${receipt.receiptNumber} mit unterschriebenem PDF festgeschrieben (SHA-256 ${hashSha256.slice(0, 12)}…).` });
  return Response.json({ ok: true });
}
