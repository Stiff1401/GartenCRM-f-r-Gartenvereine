export const instant = false;
﻿import { and, desc, eq } from "drizzle-orm";
import { io } from "next/cache";
import { db } from "@/db";
import { accounts, financialAccounts, ledgerLines, ledgerTransactions, tenantSettings } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { createAccountAction, createFinancialAccountAction, createLedgerTransactionAction, lockLedgerTransactionAction } from "@/app/actions/finance";
import { FinanceActionForm } from "@/components/finance-action-form";
import { FinanceInvoiceDrafts } from "@/components/finance-invoice-drafts";
import { FinanceDonationMandates } from "@/components/finance-donation-mandates";
import { FinanceBankImportSection } from "@/components/finance-bank-import-section";
import { FinanceReceiptUpload } from "@/components/finance-receipt-upload";
import { FinanceDatevExport } from "@/components/finance-datev-export";
import { FinanceDunningSection } from "@/components/finance-dunning-section";
import { FinanceLedgerEntryForm } from "@/components/finance-ledger-entry-form";
import { FinanceBudgetSection } from "@/components/finance-budget-section";
import { LegacyImportAssistant } from "@/components/legacy-import-assistant";

const sphereNames={ideell:"Ideeller Bereich",vermoegensverwaltung:"Vermögensverwaltung",zweckbetrieb:"Zweckbetrieb",wirtschaftlicher_geschaeftsbetrieb:"Wirtschaftlicher Geschäftsbetrieb"} as const;
const accountTypes={bank:"Girokonto",cash:"Barkasse",savings:"Sparkonto",deposit:"Kautionskonto"} as const;
const euro=(cents:number)=> (cents/100).toLocaleString("de-DE",{style:"currency",currency:"EUR"});

export default async function FinancePage(){
  const auth=await getCurrentAuth();
  if(!auth?.activeTenant||!canAccessPermission(auth,"finance.ledger:read"))return <p>Kein Zugriff auf die Finanzverwaltung.</p>;
  await io();
  const tenantId=auth.activeTenant.id;const write=canAccessPermission(auth,"finance.ledger:write");
  const[settings,bankAccounts,chart,transactions,allLines,postedLines]=await Promise.all([
    db.select().from(tenantSettings).where(eq(tenantSettings.tenantId,tenantId)).limit(1),
    db.select().from(financialAccounts).where(and(eq(financialAccounts.tenantId,tenantId),eq(financialAccounts.isActive,true))),
    db.select().from(accounts).where(and(eq(accounts.tenantId,tenantId),eq(accounts.isActive,true))).orderBy(accounts.accountNumber),
    db.select().from(ledgerTransactions).where(eq(ledgerTransactions.tenantId,tenantId)).orderBy(desc(ledgerTransactions.transactionDate),desc(ledgerTransactions.createdAt)).limit(100),
    db.select({line:ledgerLines,account:accounts}).from(ledgerLines).innerJoin(accounts,eq(ledgerLines.accountId,accounts.id)).where(eq(ledgerLines.tenantId,tenantId)),
    db.select({line:ledgerLines,account:accounts,transactionDate:ledgerTransactions.transactionDate,financialAccountId:ledgerTransactions.financialAccountId}).from(ledgerLines).innerJoin(accounts,eq(ledgerLines.accountId,accounts.id)).innerJoin(ledgerTransactions,eq(ledgerLines.transactionId,ledgerTransactions.id)).where(and(eq(ledgerLines.tenantId,tenantId),eq(ledgerTransactions.isLocked,true))),
  ]);
  const txLines=allLines.filter(({line})=>transactions.some(tx=>tx.id===line.transactionId));
  const year=new Date().getFullYear();
  const sphereTotals=Object.keys(sphereNames).map((sphere)=>{const rows=postedLines.filter(({account,transactionDate})=>account.sphere===sphere&&transactionDate.startsWith(String(year)));const income=rows.filter(({line})=>line.direction==="income").reduce((sum,{line})=>sum+line.amountCents,0);const expense=rows.filter(({line})=>line.direction==="expense").reduce((sum,{line})=>sum+line.amountCents,0);return{sphere:sphere as keyof typeof sphereNames,income,expense,net:income-expense};});
  const balances=bankAccounts.map(bank=>{const movement=postedLines.filter(row=>row.financialAccountId===bank.id).reduce((sum,{line})=>sum+(line.direction==="income"?line.amountCents:-line.amountCents),0);return{bank,balance:bank.openingBalanceCents+movement};});
  const today=new Date().toISOString().slice(0,10);
  return <div className="mx-auto max-w-6xl space-y-6">
    <header><h1 className="text-2xl font-bold">Finanzen & EÜR</h1><p className="mt-1 text-sm text-slate-600">Finanzkonten, Kontierung nach steuerlicher Sphäre und festgeschriebene EÜR für {year}.</p></header>
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{sphereTotals.map(row=><article key={row.sphere} className="rounded-xl border bg-white p-4"><h2 className="text-xs font-semibold uppercase text-slate-500">{sphereNames[row.sphere]}</h2><p className={`mt-2 text-xl font-bold ${row.net<0?"text-red-700":"text-slate-900"}`}>{euro(row.net)}</p><p className="mt-1 text-xs text-slate-500">Einnahmen {euro(row.income)} · Ausgaben {euro(row.expense)}</p></article>)}</section>
    <section className="grid gap-4 md:grid-cols-2">{balances.map(({bank,balance})=><article key={bank.id} className="rounded-xl border bg-white p-4"><div className="flex justify-between"><div><h2 className="font-semibold">{bank.name}</h2><p className="text-xs text-slate-500">{accountTypes[bank.accountType]}</p></div><div className="text-lg font-bold">{euro(balance)}</div></div></article>)}{!balances.length&&<p className="rounded-xl border bg-white p-5 text-sm text-slate-500">Noch kein Finanzkonto angelegt.</p>}</section>
    <FinanceInvoiceDrafts dueDefault={new Date(new Date().getTime()+14*24*60*60*1000).toISOString().slice(0,10)} />
    <FinanceDunningSection />
    <FinanceBudgetSection year={year} />
    <FinanceDonationMandates />
    {canAccessPermission(auth,"finance.sepa:manage")&&<LegacyImportAssistant kind="mandates"/>}
    <FinanceBankImportSection />
    <FinanceDatevExport year={year} />
    {write&&<section className="grid gap-4 lg:grid-cols-3">
      <FinanceActionForm action={createFinancialAccountAction} label="Finanzkonto speichern" className="space-y-3 rounded-xl border bg-white p-5"><h2 className="font-semibold">Bank- oder Kassenkonto</h2><input name="name" required minLength={2} placeholder="Name, z. B. Girokonto" className="w-full rounded-lg border px-3 py-2 text-sm"/><input name="accountingCode" inputMode="numeric" placeholder="DATEV-Kontonummer (optional)" className="w-full rounded-lg border px-3 py-2 text-sm"/><select name="accountType" className="w-full rounded-lg border px-3 py-2 text-sm">{Object.entries(accountTypes).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select><label className="block text-xs text-slate-600">Anfangssaldo €<input name="openingBalanceEuro" type="number" step="0.01" defaultValue="0" className="mt-1 w-full rounded border px-3 py-2 text-sm"/></label></FinanceActionForm>
      <FinanceActionForm action={createAccountAction} label="Sachkonto speichern" className="space-y-3 rounded-xl border bg-white p-5"><h2 className="font-semibold">Sachkonto</h2><p className="text-xs text-slate-500">Vereins-Kontenrahmen: {settings[0]?.skrStandard??"SKR42"}</p><input name="accountNumber" required placeholder="Kontonummer" className="w-full rounded-lg border px-3 py-2 text-sm"/><input name="name" required placeholder="Kontoname" className="w-full rounded-lg border px-3 py-2 text-sm"/><select name="kind" className="w-full rounded-lg border px-3 py-2 text-sm"><option value="income">Einnahme</option><option value="expense">Ausgabe</option></select><select name="sphere" className="w-full rounded-lg border px-3 py-2 text-sm">{Object.entries(sphereNames).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></FinanceActionForm>
      <FinanceLedgerEntryForm action={createLedgerTransactionAction} bankAccounts={bankAccounts} accounts={chart.map(account=>({id:account.id,accountNumber:account.accountNumber,name:account.name,sphere:sphereNames[account.sphere]}))} today={today}/>
    </section>}
    <section className="overflow-hidden rounded-xl border bg-white"><h2 className="px-5 pt-5 font-semibold">Buchungen</h2><div className="overflow-x-auto"><table className="mt-3 w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Datum / Buchung</th><th className="px-4 py-3">Finanzkonto</th><th className="px-4 py-3">Sachkonto / Sphäre</th><th className="px-4 py-3">Betrag</th><th className="px-4 py-3">Status</th></tr></thead><tbody className="divide-y">{transactions.map(tx=>{const line=txLines.find(({line})=>line.transactionId===tx.id);const account=line?.account;return <tr key={tx.id}><td className="px-4 py-3"><span className="font-medium">{tx.transactionDate}</span><div className="text-xs text-slate-500">{tx.description}{tx.receiptReference?` · Beleg ${tx.receiptReference}`:""}</div><FinanceReceiptUpload transactionId={tx.id} hasReceipt={Boolean(tx.receiptObjectKey)} locked={tx.isLocked}/></td><td className="px-4 py-3">{bankAccounts.find(bank=>bank.id===tx.financialAccountId)?.name||"—"}</td><td className="px-4 py-3">{account?`${account.accountNumber} · ${account.name}`:"—"}{account&&<div className="text-xs text-slate-500">{sphereNames[account.sphere]}</div>}</td><td className={`px-4 py-3 font-semibold ${line?.line.direction==="expense"?"text-red-700":"text-emerald-700"}`}>{line?.line.direction==="expense"?"−":"+"}{euro(tx.totalAmountCents)}</td><td className="px-4 py-3">{tx.isLocked?<span title={tx.hashSha256??""} className="text-emerald-700">Festgeschrieben · {tx.hashSha256?.slice(0,10)}…</span>:<>{write?<FinanceActionForm action={lockLedgerTransactionAction} label="Festschreiben" className="space-y-1"><input type="hidden" name="transactionId" value={tx.id}/></FinanceActionForm>:"Entwurf"}</>}</td></tr>})}</tbody></table>{!transactions.length&&<p className="p-5 text-sm text-slate-500">Noch keine Buchungen vorhanden.</p>}</div></section>
  </div>;
}
