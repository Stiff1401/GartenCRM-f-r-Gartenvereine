import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { bankTransactions, invoices, paymentAllocations, returnDebitCases } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "finance.ledger:write")) return Response.json({ error: "Keine Berechtigung für Rücklastschriften." }, { status: 403 });
  let data: { transactionId?: unknown; invoiceId?: unknown; feeCents?: unknown };
  try { data = await request.json() as typeof data; } catch { return Response.json({ error: "Ungültige Anfrage." }, { status: 400 }); }
  if (typeof data.transactionId !== "string" || !/^[0-9a-f-]{36}$/i.test(data.transactionId) || typeof data.invoiceId !== "string" || !/^[0-9a-f-]{36}$/i.test(data.invoiceId) || !Number.isSafeInteger(data.feeCents) || Number(data.feeCents) < 0 || Number(data.feeCents) > 100000) return Response.json({ error: "Bankumsatz, Rechnung und Gebühr prüfen." }, { status: 400 });
  const tenantId = auth.activeTenant.id;
  const [transaction] = await db.select().from(bankTransactions).where(and(eq(bankTransactions.id, data.transactionId), eq(bankTransactions.tenantId, tenantId))).limit(1);
  const [invoice] = await db.select().from(invoices).where(and(eq(invoices.id, data.invoiceId), eq(invoices.tenantId, tenantId))).limit(1);
  if (!transaction || !invoice) return Response.json({ error: "Bankumsatz oder Rechnung gehört nicht zu diesem Verein." }, { status: 404 });
  if (transaction.amountCents >= 0 || !["issued", "partially_paid", "paid"].includes(invoice.status)) return Response.json({ error: "Nur negative Bankumsätze und festgeschriebene Rechnungen können als Rücklastschrift erfasst werden." }, { status: 409 });
  const [existing] = await db.select({ id: returnDebitCases.id }).from(returnDebitCases).where(and(eq(returnDebitCases.bankTransactionId, transaction.id), eq(returnDebitCases.tenantId, tenantId))).limit(1);
  if (existing) return Response.json({ error: "Diese Rücklastschrift wurde bereits erfasst." }, { status: 409 });
  const [total] = await db.select({ amount: sql<number>`coalesce(sum(${paymentAllocations.amountCents}), 0)` }).from(paymentAllocations).where(and(eq(paymentAllocations.invoiceId, invoice.id), eq(paymentAllocations.tenantId, tenantId)));
  const [previousFees] = await db.select({ amount: sql<number>`coalesce(sum(${returnDebitCases.feeCents}), 0)` }).from(returnDebitCases).where(and(eq(returnDebitCases.invoiceId, invoice.id), eq(returnDebitCases.tenantId, tenantId)));
  const reversedAmountCents = Math.min(Math.abs(transaction.amountCents), Number(total.amount));
  if (reversedAmountCents <= 0) return Response.json({ error: "Für diese Rechnung gibt es keinen zu stornierenden Zahlungseingang." }, { status: 409 });
  const remainingCents = Number(total.amount) - reversedAmountCents;
  const receivableCents = invoice.totalAmountCents + Number(previousFees.amount) + Number(data.feeCents);
  const invoiceStatus = remainingCents >= receivableCents ? "paid" : remainingCents > 0 ? "partially_paid" : "issued";
  await db.transaction(async tx => {
    await tx.insert(paymentAllocations).values({ tenantId, bankTransactionId: transaction.id, invoiceId: invoice.id, amountCents: -reversedAmountCents, createdByUserId: auth.user.id });
    await tx.insert(returnDebitCases).values({ tenantId, bankTransactionId: transaction.id, invoiceId: invoice.id, reversedAmountCents, feeCents: Number(data.feeCents), createdByUserId: auth.user.id });
    await tx.update(invoices).set({ status: invoiceStatus }).where(and(eq(invoices.id, invoice.id), eq(invoices.tenantId, tenantId)));
    await tx.update(bankTransactions).set({ matchedInvoiceId: invoice.id }).where(and(eq(bankTransactions.id, transaction.id), eq(bankTransactions.tenantId, tenantId)));
  });
  await recordAuditLog({ tenantId, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "update", entityType: "return_debit", entityId: transaction.id, summary: `Rücklastschrift ${transaction.id} zu Rechnung ${invoice.invoiceNumber}: ${ (reversedAmountCents / 100).toFixed(2) } EUR zurückgebucht; Gebühr ${ (Number(data.feeCents) / 100).toFixed(2) } EUR erfasst.` });
  return Response.json({ ok: true, invoiceStatus });
}
