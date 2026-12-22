import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { billingRunLines, billingRuns, creditNotes, invoices, members, paymentAllocations, returnDebitCases } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { createInvoiceDraftsAction, issueInvoiceAction } from "@/app/actions/finance";
import { FinanceActionForm } from "@/components/finance-action-form";
import { SepaExportForm } from "@/components/sepa-export-form";

const euro=(cents:number)=>(cents/100).toLocaleString("de-DE",{style:"currency",currency:"EUR"});

export async function FinanceInvoiceDrafts({dueDefault}:{dueDefault:string}){
  const auth=await getCurrentAuth();if(!auth?.activeTenant||!canAccessPermission(auth,"billing:read"))return null;
  const tenantId=auth.activeTenant.id;
  const[runs,lines,docs,people,credits,allocations,returnFees]=await Promise.all([
    db.select().from(billingRuns).where(eq(billingRuns.tenantId,tenantId)).orderBy(desc(billingRuns.billingYear)),
    db.select().from(billingRunLines).where(eq(billingRunLines.tenantId,tenantId)),
    db.select().from(invoices).where(eq(invoices.tenantId,tenantId)).orderBy(desc(invoices.createdAt)),
    db.select().from(members).where(eq(members.tenantId,tenantId)),
    db.select().from(creditNotes).where(eq(creditNotes.tenantId,tenantId)),
    db.select().from(paymentAllocations).where(eq(paymentAllocations.tenantId,tenantId)),
    db.select().from(returnDebitCases).where(eq(returnDebitCases.tenantId,tenantId)),
  ]);
  if(!runs.length&&!docs.length)return null;
  const canWrite=canAccessPermission(auth,"billing:write");
  const canSepa=canAccessPermission(auth,"finance.sepa:manage");
  const payable=docs.filter(invoice=>(invoice.status==="issued"||invoice.status==="partially_paid")&&!invoice.sepaExportedAt).map(invoice=>({id:invoice.id,number:invoice.invoiceNumber,member:(()=>{const member=people.find(person=>person.id===invoice.memberId);return member?`${member.firstName} ${member.lastName}`:"—";})(),amountCents:invoice.totalAmountCents+returnFees.filter(fee=>fee.invoiceId===invoice.id).reduce((sum,fee)=>sum+fee.feeCents,0)-credits.filter(note=>note.invoiceId===invoice.id).reduce((sum,note)=>sum+note.amountCents,0)-allocations.filter(allocation=>allocation.invoiceId===invoice.id).reduce((sum,allocation)=>sum+allocation.amountCents,0),dueDate:invoice.dueDate??dueDefault})).filter(invoice=>invoice.amountCents>0);
  return <section className="space-y-4 rounded-xl border bg-white p-5"><div><h2 className="font-semibold">Rechnungsentwürfe</h2><p className="mt-1 text-xs text-slate-500">Ersatzgeldpositionen lassen sich pro Mitglied in einen Entwurf übernehmen. Entwürfe sind noch nicht versandt oder festgeschrieben.</p></div>
    {runs.map(run=>{const runLines=lines.filter(line=>line.billingRunId===run.id);const runInvoices=docs.filter(invoice=>invoice.billingRunId===run.id);const remaining=runLines.length-runInvoices.length;return <article key={run.id} className="rounded-lg border p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-medium">Arbeitsstunden-Abrechnung {run.billingYear}</h3><p className="text-xs text-slate-500">{runLines.length} Positionen · {runInvoices.length} Rechnungsentwürfe · {run.status}</p></div>{canWrite&&remaining>0&&<FinanceActionForm action={createInvoiceDraftsAction} label={`${remaining} Rechnungsentwurf${remaining===1?"":"e"} anlegen`}><input type="hidden" name="billingRunId" value={run.id}/></FinanceActionForm>}</div>
      {runInvoices.length>0&&<div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Rechnung</th><th className="px-3 py-2">Mitglied</th><th className="px-3 py-2">Betrag</th><th className="px-3 py-2">Status / Aktion</th></tr></thead><tbody className="divide-y">{runInvoices.map(invoice=>{const member=people.find(person=>person.id===invoice.memberId);return <tr key={invoice.id}><td className="px-3 py-2 font-medium"><a className="text-emerald-800 underline" href={`/app/finance/invoices/${invoice.id}`}>{invoice.invoiceNumber}</a></td><td className="px-3 py-2">{member?`${member.firstName} ${member.lastName}`:"—"}</td><td className="px-3 py-2 font-semibold">{euro(invoice.totalAmountCents)}</td><td className="px-3 py-2">{invoice.status==="draft"?canWrite?<FinanceActionForm action={issueInvoiceAction} label="Festschreiben" className="space-y-1"><input type="hidden" name="invoiceId" value={invoice.id}/><label className="block text-xs text-slate-500">Fällig am<input name="dueDate" type="date" defaultValue={dueDefault} className="ml-1 rounded border px-2 py-1"/></label></FinanceActionForm>:"Entwurf":invoice.status==="issued"?`Festgeschrieben · fällig ${invoice.dueDate}`:invoice.status}</td></tr>;})}</tbody></table></div>}
    </article>;})}
    {canSepa&&payable.length>0&&<SepaExportForm invoices={payable}/>}
  </section>;
}
