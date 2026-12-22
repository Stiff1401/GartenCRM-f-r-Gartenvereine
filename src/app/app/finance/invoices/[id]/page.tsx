export const instant = false;
﻿import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { creditNotes, invoiceLines, invoices, members, paymentAllocations, returnDebitCases, sepaMandates, tenantSettings } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { FinancePrintButton } from "@/components/finance-print-button";
import { FinanceCreditNoteForm } from "@/components/finance-credit-note-form";

export default async function InvoicePreview({ params }: { params: Promise<{ id: string }> }) {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "billing:read")) notFound();
  const { id } = await params; const tenantId = auth.activeTenant.id;
  const [invoice] = await db.select().from(invoices).where(and(eq(invoices.id, id), eq(invoices.tenantId, tenantId))).limit(1);
  if (!invoice) notFound();
  const [[member], [settings], lines, [mandate], credits, payments, returnCases] = await Promise.all([
    db.select().from(members).where(and(eq(members.id, invoice.memberId), eq(members.tenantId, tenantId))).limit(1),
    db.select().from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1),
    db.select().from(invoiceLines).where(and(eq(invoiceLines.invoiceId, invoice.id), eq(invoiceLines.tenantId, tenantId))),
    db.select().from(sepaMandates).where(and(eq(sepaMandates.memberId, invoice.memberId), eq(sepaMandates.tenantId, tenantId), eq(sepaMandates.status, "active"))).limit(1),
    db.select().from(creditNotes).where(and(eq(creditNotes.invoiceId, invoice.id), eq(creditNotes.tenantId, tenantId))),
    db.select().from(paymentAllocations).where(and(eq(paymentAllocations.invoiceId, invoice.id), eq(paymentAllocations.tenantId, tenantId))),
    db.select().from(returnDebitCases).where(and(eq(returnDebitCases.invoiceId, invoice.id), eq(returnDebitCases.tenantId, tenantId))),
  ]);
  const euro = (cents: number) => (cents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
  const credited = credits.reduce((sum, item) => sum + item.amountCents, 0);
  const paidCents = payments.reduce((sum, item) => sum + item.amountCents, 0);
  const returnFeesCents = returnCases.reduce((sum, item) => sum + item.feeCents, 0);
  const dueCents = Math.max(0, invoice.totalAmountCents + returnFeesCents - credited - paidCents);
  return <main className="mx-auto max-w-3xl space-y-5 p-6"><div className="flex items-center justify-between print:hidden"><a href="/app/finance" className="text-sm text-emerald-800 underline">Zurück zur Finanzverwaltung</a><FinancePrintButton/></div><article className="space-y-5 border bg-white p-8 print:border-0 print:p-0">
    <header className="border-b pb-4"><h1 className="text-2xl font-bold">Rechnung · {invoice.invoiceNumber}</h1><p className="mt-1 text-sm text-slate-500">Status: {invoice.status}</p>{invoice.originalPdfObjectKey && <a className="mt-2 inline-block text-sm text-emerald-800 underline print:hidden" href={`/api/finance/documents?id=${invoice.id}&type=invoice`} target="_blank" rel="noreferrer">Archiviertes Original-PDF öffnen</a>}</header>
    <div className="grid grid-cols-2 gap-8 text-sm"><section><h2 className="font-semibold">Verein</h2><p>{settings?.legalName ?? auth.activeTenant.name}</p><p>{settings?.street ?? "Vereinsanschrift fehlt"}</p><p>{[settings?.postalCode, settings?.city].filter(Boolean).join(" ")}</p><p>{settings?.contactEmail}</p><p>Steuernummer: {settings?.taxNumber ?? "nicht hinterlegt"}</p></section><section><h2 className="font-semibold">Rechnungsempfänger</h2><p>{member ? `${member.firstName} ${member.lastName}` : "Mitglied nicht gefunden"}</p><p>{member?.street}</p><p>{[member?.postalCode, member?.city].filter(Boolean).join(" ")}</p><p>Mitgliedsnummer: {member?.memberNumber}</p></section></div>
    <div className="flex justify-between border-y py-3 text-sm"><span>Rechnungsdatum {invoice.issueDate}</span><span>Fällig am {invoice.dueDate ?? "—"}</span></div>
    <table className="w-full text-left text-sm"><thead><tr className="border-b text-xs uppercase text-slate-500"><th className="py-2">Position</th><th className="py-2 text-right">Betrag</th></tr></thead><tbody>{lines.map(line => <tr key={line.id} className="border-b"><td className="py-3">{line.description}</td><td className="py-3 text-right">{euro(line.amountCents)}</td></tr>)}</tbody><tfoot><tr><th className="pt-3 text-left">Rechnungsbetrag</th><th className="pt-3 text-right">{euro(invoice.totalAmountCents)}</th></tr>{returnFeesCents > 0 && <tr><td className="pt-1">Erfasste Rücklastschriftgebühren</td><td className="pt-1 text-right">{euro(returnFeesCents)}</td></tr>}{credited > 0 && <tr><td className="pt-1">Gutschriften</td><td className="pt-1 text-right">−{euro(credited)}</td></tr>}{paidCents > 0 && <tr><td className="pt-1">Zahlungen</td><td className="pt-1 text-right">−{euro(paidCents)}</td></tr>}<tr><th className="pt-1 text-left">Offener Restbetrag</th><th className="pt-1 text-right">{euro(dueCents)}</th></tr></tfoot></table>
    {credits.length > 0 && <section className="space-y-2 border-t pt-4"><h2 className="font-semibold">Gutschriften</h2>{credits.map(note => <div key={note.id} className="flex flex-wrap justify-between gap-2 text-sm"><span>{note.creditNoteNumber} · {note.issueDate} · {note.reason}</span><span>{euro(note.amountCents)} <a className="ml-2 text-emerald-800 underline" href={`/api/finance/documents?id=${note.id}&type=credit-note`} target="_blank" rel="noreferrer">PDF</a></span></div>)}</section>}
    {invoice.sepaExportedAt && <section className="border-t pt-4 text-sm"><h2 className="font-semibold">SEPA-Vorankündigung</h2><p>Einzug am {invoice.dueDate ?? "Fälligkeitsdatum nicht gesetzt"} über {euro(dueCents)} durch {settings?.legalName ?? auth.activeTenant.name}.</p><p>Gläubiger-ID: {settings?.creditorId ?? "nicht hinterlegt"} · Mandatsreferenz: {mandate?.mandateReference ?? "aktives Mandat nicht gefunden"}</p></section>}
    {invoice.hashSha256 && <p className="break-all text-xs text-slate-500">SHA-256 Original-PDF: {invoice.hashSha256}</p>}
  </article>
  {canAccessPermission(auth, "billing:write") && invoice.status !== "draft" && invoice.status !== "cancelled" && <FinanceCreditNoteForm invoiceId={invoice.id} maxCents={Math.max(0, invoice.totalAmountCents - credited)}/>}
  </main>;
}
