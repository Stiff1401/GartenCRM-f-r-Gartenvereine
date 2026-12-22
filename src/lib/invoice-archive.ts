import { createHash, randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { invoices, invoiceLines, members, tenantSettings } from "@/db/schema";
import { createS3Client } from "@/lib/infra";
import { createInvoicePdf } from "@/lib/finance-pdf";

export async function archiveInvoiceOriginal(input: { tenantId: string; fallbackTenantName: string; invoice: typeof invoices.$inferSelect; lines: Array<typeof invoiceLines.$inferSelect>; dueDate: string }) {
  const [memberRows, settingsRows] = await Promise.all([
    db.select().from(members).where(and(eq(members.id, input.invoice.memberId), eq(members.tenantId, input.tenantId))).limit(1),
    db.select().from(tenantSettings).where(eq(tenantSettings.tenantId, input.tenantId)).limit(1),
  ]);
  const member = memberRows[0]; const settings = settingsRows[0];
  if (!member) throw new Error("Rechnungsempfänger wurde nicht gefunden.");
  const pdf = await createInvoicePdf({ number: input.invoice.invoiceNumber, issueDate: input.invoice.issueDate, dueDate: input.dueDate, issuer: { name: settings?.legalName ?? input.fallbackTenantName, street: settings?.street, postalCode: settings?.postalCode, city: settings?.city }, recipient: { name: `${member.firstName} ${member.lastName}`, street: member.street, postalCode: member.postalCode, city: member.city }, lines: input.lines.map(line => ({ description: line.description, amountCents: line.amountCents })), totalCents: input.invoice.totalAmountCents });
  const hash = createHash("sha256").update(pdf).digest("hex"); const key = `${input.tenantId}/finance/invoices/${input.invoice.id}/${randomUUID()}.pdf`;
  await createS3Client().send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET ?? "garten-crm", Key: key, Body: pdf, ContentType: "application/pdf", ServerSideEncryption: "AES256" }));
  return { hash, key };
}
