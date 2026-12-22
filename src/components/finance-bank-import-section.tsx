import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { bankImports, bankTransactions, financialAccounts, invoices, paymentAllocations, returnDebitCases } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { FinanceBankImportForm } from "@/components/finance-bank-import";
import { FinanceBankMatch } from "@/components/finance-bank-match";
import { FinanceReturnDebit } from "@/components/finance-return-debit";

const euro = (cents: number) => (Math.abs(cents) / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });

export async function FinanceBankImportSection() {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "finance.ledger:read")) return null;
  const tenantId = auth.activeTenant.id;
  const [accounts, imports, rows, invoicesList, allocations, returns] = await Promise.all([
    db.select().from(financialAccounts).where(eq(financialAccounts.tenantId, tenantId)),
    db.select().from(bankImports).where(eq(bankImports.tenantId, tenantId)).orderBy(desc(bankImports.createdAt)).limit(10),
    db.select().from(bankTransactions).where(eq(bankTransactions.tenantId, tenantId)).orderBy(desc(bankTransactions.transactionDate)).limit(100),
    db.select({ id: invoices.id, invoiceNumber: invoices.invoiceNumber, totalAmountCents: invoices.totalAmountCents }).from(invoices).where(eq(invoices.tenantId, tenantId)),
    db.select({ bankTransactionId: paymentAllocations.bankTransactionId, invoiceId: paymentAllocations.invoiceId, amountCents: sql<number>`sum(${paymentAllocations.amountCents})` }).from(paymentAllocations).where(eq(paymentAllocations.tenantId, tenantId)).groupBy(paymentAllocations.bankTransactionId, paymentAllocations.invoiceId),
    db.select().from(returnDebitCases).where(eq(returnDebitCases.tenantId, tenantId)),
  ]);
  const write = canAccessPermission(auth, "finance.ledger:write");
  const invoiceRows = invoicesList.map(invoice => ({ ...invoice, allocatedCents: allocations.filter(row => row.invoiceId === invoice.id).reduce((sum, row) => sum + Number(row.amountCents), 0) }));
  return <section className="space-y-4 rounded-xl border bg-white p-5"><div><h2 className="font-semibold">Bankabgleich</h2><p className="mt-1 text-xs text-slate-500">CSV- und CAMT.053-Umsätze; Zahlungseingänge lassen sich mit Teilbeträgen auf mehrere Rechnungen verteilen. Rücklastschriftgebühren werden als offene Forderung zur Rechnung übernommen und beim nächsten SEPA-Einzug berücksichtigt.</p></div>
    {write && <FinanceBankImportForm accounts={accounts.map(account => ({ id: account.id, name: account.name }))} />}
    {imports.length > 0 && <div className="text-xs text-slate-500">Letzte Importe: {imports.map(item => `${item.fileName} (${item.sourceFormat})`).join(" · ")}</div>}
    {rows.length > 0 && <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Datum</th><th className="px-3 py-2">Name / Verwendungszweck</th><th className="px-3 py-2">Betrag</th><th className="px-3 py-2">Zuordnung / Guthaben</th></tr></thead><tbody className="divide-y">{rows.map(row => { const allocatedCents = allocations.filter(item => item.bankTransactionId === row.id).reduce((sum, item) => sum + Number(item.amountCents), 0); const returned = returns.find(item => item.bankTransactionId === row.id); return <tr key={row.id}><td className="px-3 py-2">{row.transactionDate}</td><td className="px-3 py-2">{row.counterpartyName || "—"}<span className="block max-w-sm truncate text-xs text-slate-500">{row.reference || ""}{row.matchedInvoiceId ? ` · Vorschlag ${invoicesList.find(invoice => invoice.id === row.matchedInvoiceId)?.invoiceNumber || "Rechnung"}` : ""}</span></td><td className={`px-3 py-2 font-semibold ${row.amountCents < 0 ? "text-red-700" : "text-emerald-700"}`}>{row.amountCents < 0 ? "−" : "+"}{euro(row.amountCents)}</td><td className="px-3 py-2">{write && row.amountCents > 0 ? <FinanceBankMatch transactionId={row.id} paymentAmountCents={row.amountCents} allocatedCents={allocatedCents} invoices={invoiceRows}/> : row.amountCents < 0 && write && !returned ? <FinanceReturnDebit transactionId={row.id} invoices={invoiceRows}/> : returned ? `${euro(returned.reversedAmountCents)} zurückgebucht · Gebühr ${euro(returned.feeCents)}` : allocatedCents ? `${euro(allocatedCents)} zugeordnet` : row.amountCents < 0 ? "Rücklastschrift erfasst" : "Nicht zugeordnet"}</td></tr>; })}</tbody></table></div>}
  </section>;
}
