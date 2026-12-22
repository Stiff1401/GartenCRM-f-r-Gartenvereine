export const instant = false;
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { dunningNotices, invoices, members, tenantSettings } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { FinancePrintButton } from "@/components/finance-print-button";

export default async function DunningPreview({params}:{params:Promise<{id:string}>}){
 const auth=await getCurrentAuth();if(!auth?.activeTenant||!canAccessPermission(auth,"billing:read"))notFound();const{id}=await params;const tenantId=auth.activeTenant.id;
 const[notice]=await db.select().from(dunningNotices).where(and(eq(dunningNotices.id,id),eq(dunningNotices.tenantId,tenantId))).limit(1);if(!notice)notFound();
 const[[invoice],[settings]]=await Promise.all([db.select().from(invoices).where(and(eq(invoices.id,notice.invoiceId),eq(invoices.tenantId,tenantId))).limit(1),db.select().from(tenantSettings).where(eq(tenantSettings.tenantId,tenantId)).limit(1)]);if(!invoice)notFound();const[member]=await db.select().from(members).where(and(eq(members.id,invoice.memberId),eq(members.tenantId,tenantId))).limit(1);
 const euro=(cents:number)=>(cents/100).toLocaleString("de-DE",{style:"currency",currency:"EUR"});
 return <main className="mx-auto max-w-3xl space-y-5 p-6"><div className="flex items-center justify-between print:hidden"><a href="/app/finance" className="text-sm text-emerald-800 underline">Zurück zur Finanzverwaltung</a><FinancePrintButton/></div><article className="space-y-5 border bg-white p-8 print:border-0 print:p-0"><header><p className="font-semibold">{settings?.legalName??auth.activeTenant.name}</p><p>{settings?.street} · {settings?.postalCode} {settings?.city}</p></header><div className="border-y py-4"><h1 className="text-2xl font-bold">Zahlungserinnerung / Mahnung</h1><p>Mahnstufe {notice.level} · zu Rechnung {invoice.invoiceNumber}</p></div><section><p>{member?`${member.firstName} ${member.lastName}`:""}</p><p>{member?.street}</p><p>{member?.postalCode} {member?.city}</p></section><p className="whitespace-pre-line">{notice.textSnapshot}</p><dl className="grid grid-cols-2 gap-2 border-y py-4 text-sm"><dt>Rechnungsbetrag</dt><dd>{euro(invoice.totalAmountCents)}</dd><dt>Mahngebühr</dt><dd>{euro(notice.feeCents)}</dd><dt>Verzugszinsen</dt><dd>{euro(notice.interestCents)}</dd><dt>Zusätzliche Mahnkosten</dt><dd>{euro(notice.feeCents+notice.interestCents)}</dd></dl><p className="text-xs text-slate-500">Status: {notice.status}. Diese Druckansicht wird nicht automatisch versandt oder als PDF archiviert. Versand und rechtliche Prüfung erfolgen durch den Verein.</p></article></main>;
}
