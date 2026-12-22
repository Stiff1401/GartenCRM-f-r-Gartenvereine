import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { bankTransactions, creditNotes, invoices, paymentAllocations, returnDebitCases, sepaMandates } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "finance.ledger:write")) return Response.json({ error: "Keine Berechtigung für Zahlungszuordnungen." }, { status: 403 });
  let data: { transactionId?: unknown; invoiceId?: unknown; amountCents?: unknown };
  try { data = await request.json() as typeof data; } catch { return Response.json({ error: "Ungültige Anfrage." }, { status: 400 }); }
  if (typeof data.transactionId !== "string" || !/^[0-9a-f-]{36}$/i.test(data.transactionId) || typeof data.invoiceId !== "string" || !/^[0-9a-f-]{36}$/i.test(data.invoiceId) || !Number.isSafeInteger(data.amountCents) || Number(data.amountCents) <= 0) return Response.json({ error: "Umsatz, Rechnung und positiver Teilbetrag sind erforderlich." }, { status: 400 });
  const tenantId = auth.activeTenant.id; const amountCents = Number(data.amountCents);
  const [transaction] = await db.select().from(bankTransactions).where(and(eq(bankTransactions.id, data.transactionId), eq(bankTransactions.tenantId, tenantId))).limit(1);
  const [invoice] = await db.select().from(invoices).where(and(eq(invoices.id, data.invoiceId), eq(invoices.tenantId, tenantId))).limit(1);
  if (!transaction || !invoice) return Response.json({ error: "Umsatz oder Rechnung gehört nicht zu diesem Verein." }, { status: 404 });
  if (transaction.amountCents <= 0) return Response.json({ error: "Nur Zahlungseingänge können Rechnungen ausgleichen." }, { status: 409 });
  const [transactionTotals] = await db.select({ amount: sql<number>`coalesce(sum(${paymentAllocations.amountCents}), 0)` }).from(paymentAllocations).where(and(eq(paymentAllocations.bankTransactionId, transaction.id), eq(paymentAllocations.tenantId, tenantId)));
  const [[invoiceTotals], [creditTotals], [returnFees]] = await Promise.all([
    db.select({ amount: sql<number>`coalesce(sum(${paymentAllocations.amountCents}), 0)` }).from(paymentAllocations).where(and(eq(paymentAllocations.invoiceId, invoice.id), eq(paymentAllocations.tenantId, tenantId))),
    db.select({ amount: sql<number>`coalesce(sum(${creditNotes.amountCents}), 0)` }).from(creditNotes).where(and(eq(creditNotes.invoiceId, invoice.id), eq(creditNotes.tenantId, tenantId))),
    db.select({ amount: sql<number>`coalesce(sum(${returnDebitCases.feeCents}), 0)` }).from(returnDebitCases).where(and(eq(returnDebitCases.invoiceId, invoice.id), eq(returnDebitCases.tenantId, tenantId))),
  ]);
  const credited = Number(creditTotals.amount);
  const receivableCents = invoice.totalAmountCents + Number(returnFees.amount);
  if (amountCents > transaction.amountCents - Number(transactionTotals.amount)) return Response.json({ error: "Teilbetrag ist höher als der noch nicht zugeordnete Zahlungseingang." }, { status: 409 });
  if (amountCents > receivableCents - credited - Number(invoiceTotals.amount)) return Response.json({ error: "Teilbetrag übersteigt den noch offenen Rechnungsbetrag einschließlich Rücklastschriftgebühren; überschüssiges Guthaben bleibt unzugeordnet." }, { status: 409 });
  if (invoice.status !== "issued" && invoice.status !== "partially_paid") return Response.json({ error: "Nur festgeschriebene offene Rechnungen können ausgeglichen werden." }, { status: 409 });
  await db.transaction(async tx => {
    await tx.insert(paymentAllocations).values({ tenantId, bankTransactionId: transaction.id, invoiceId: invoice.id, amountCents, createdByUserId: auth.user.id });
    const paid = Number(invoiceTotals.amount) + amountCents;
    await tx.update(invoices).set({ status: paid + credited >= receivableCents ? "paid" : "partially_paid" }).where(and(eq(invoices.id, invoice.id), eq(invoices.tenantId, tenantId)));
    await tx.update(bankTransactions).set({ matchedInvoiceId: invoice.id }).where(and(eq(bankTransactions.id, transaction.id), eq(bankTransactions.tenantId, tenantId)));
    if (paid + credited >= receivableCents && invoice.sepaExportedAt) await tx.update(sepaMandates).set({ sequenceType: "RCUR", updatedAt: new Date() }).where(and(eq(sepaMandates.memberId, invoice.memberId), eq(sepaMandates.tenantId, tenantId), eq(sepaMandates.sequenceType, "FRST")));
  });
  await recordAuditLog({ tenantId, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "update", entityType: "payment_allocation", summary: `${(amountCents / 100).toFixed(2)} EUR aus Bankumsatz Rechnung ${invoice.invoiceNumber} zugeordnet.` });
  return Response.json({ ok: true, invoiceStatus: Number(invoiceTotals.amount) + amountCents + credited >= receivableCents ? "paid" : "partially_paid" });
}
