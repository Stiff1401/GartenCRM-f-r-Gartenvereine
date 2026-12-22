import { and, desc, eq, inArray, lt } from "drizzle-orm";
import { io } from "next/cache";
import { db } from "@/db";
import { dunningNotices, dunningPolicies, invoices, members } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { FinanceDunningActions } from "@/components/finance-dunning-actions";
import { FinanceDunningPolicyForm } from "@/components/finance-dunning-policy-form";

export async function FinanceDunningSection() {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "billing:read")) return null;
  await io();
  const tenantId = auth.activeTenant.id; const today = new Date().toISOString().slice(0, 10);
  const [overdue, notices, people, policyRows] = await Promise.all([
    db.select().from(invoices).where(and(eq(invoices.tenantId, tenantId), inArray(invoices.status, ["issued","partially_paid"]), lt(invoices.dueDate, today))),
    db.select().from(dunningNotices).where(eq(dunningNotices.tenantId, tenantId)).orderBy(desc(dunningNotices.createdAt)),
    db.select().from(members).where(eq(members.tenantId, tenantId)),
    db.select().from(dunningPolicies).where(eq(dunningPolicies.tenantId, tenantId)).limit(1),
  ]);
  const policy=policyRows[0]??{graceDays:14,intervalDays:14,fee1Cents:0,fee2Cents:0,fee3Cents:0,annualInterestBasisPoints:0,text1:"Zahlungserinnerung: Bitte begleichen Sie die offene Rechnung.",text2:"1. Mahnung: Bitte begleichen Sie die offene Rechnung.",text3:"Weitere Mahnung: Bitte begleichen Sie die offene Rechnung."};
  return <section className="space-y-3 rounded-xl border bg-white p-5"><div><h2 className="font-semibold">Mahnwesen</h2><p className="mt-1 text-xs text-slate-500">Überfällige Rechnungen, konfigurierbare Mahnstufen und manuelle Versandmarkierung. Es wird keine Nachricht automatisch versandt.</p></div>{canAccessPermission(auth,"billing:write")&&<FinanceDunningPolicyForm initial={policy}/ >}{overdue.map(invoice => { const latest = notices.find(item => item.invoiceId === invoice.id); const member = people.find(item => item.id === invoice.memberId); return <article key={invoice.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"><div><strong>{invoice.invoiceNumber}</strong> · {member ? `${member.firstName} ${member.lastName}` : "—"}<span className="block text-xs text-slate-500">Fällig {invoice.dueDate} · {(invoice.totalAmountCents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" })}{latest ? ` · Mahnstufe ${latest.level} (${latest.status})` : " · noch ungemahnt"}</span></div><div className="flex items-center gap-2">{latest&&<a className="text-xs text-emerald-800 underline" href={`/app/finance/dunning/${latest.id}`}>Vorschau</a>}<FinanceDunningActions invoiceId={invoice.id} noticeId={latest?.id ?? null} status={latest?.status ?? null}/></div></article>; })}{!overdue.length && <p className="text-sm text-slate-500">Keine überfälligen festgeschriebenen Rechnungen.</p>}</section>;
}
