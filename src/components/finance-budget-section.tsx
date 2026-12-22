import { and, eq, gte, lt } from "drizzle-orm";
import { db } from "@/db";
import { accounts, financialBudgets, ledgerLines, ledgerTransactions } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { createFinancialBudgetAction } from "@/app/actions/finance";
import { FinanceActionForm } from "@/components/finance-action-form";

const euro=(cents:number)=>(cents/100).toLocaleString("de-DE",{style:"currency",currency:"EUR"});
export async function FinanceBudgetSection({year}:{year:number}){
  const auth=await getCurrentAuth();if(!auth?.activeTenant||!canAccessPermission(auth,"finance.ledger:read"))return null;
  const tenantId=auth.activeTenant.id;const[chart,budgets,actuals]=await Promise.all([
    db.select().from(accounts).where(and(eq(accounts.tenantId,tenantId),eq(accounts.isActive,true))).orderBy(accounts.accountNumber),
    db.select({budget:financialBudgets,account:accounts}).from(financialBudgets).innerJoin(accounts,eq(financialBudgets.accountId,accounts.id)).where(and(eq(financialBudgets.tenantId,tenantId),eq(financialBudgets.budgetYear,year))),
    db.select({accountId:ledgerLines.accountId,amount:ledgerLines.amountCents,direction:ledgerLines.direction}).from(ledgerLines).innerJoin(ledgerTransactions,eq(ledgerLines.transactionId,ledgerTransactions.id)).where(and(eq(ledgerLines.tenantId,tenantId),eq(ledgerTransactions.isLocked,true),gte(ledgerTransactions.transactionDate,`${year}-01-01`),lt(ledgerTransactions.transactionDate,`${year+1}-01-01`))),
  ]);
  const write=canAccessPermission(auth,"finance.ledger:write");const fmt=(accountId:string)=>actuals.filter(row=>row.accountId===accountId).reduce((sum,row)=>sum+row.amount,0);
  return <section className="space-y-3 rounded-xl border bg-white p-5"><div><h2 className="font-semibold">Haushaltsplan · Soll / Ist {year}</h2><p className="mt-1 text-xs text-slate-500">Vergleich geplanter Beträge mit festgeschriebenen Buchungen je Sachkonto.</p></div>{write&&<FinanceActionForm action={createFinancialBudgetAction} label="Budget speichern" className="grid gap-2 sm:grid-cols-4"><input type="hidden" name="budgetYear" value={year}/><select name="accountId" required className="rounded border px-3 py-2 text-sm"><option value="">Sachkonto</option>{chart.map(account=><option key={account.id} value={account.id}>{account.accountNumber} · {account.name}</option>)}</select><input name="plannedAmountEuro" type="number" min="0.01" step="0.01" required placeholder="Jahresbudget €" className="rounded border px-3 py-2 text-sm"/></FinanceActionForm>}{budgets.length>0?<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Sachkonto</th><th className="px-3 py-2">Budget</th><th className="px-3 py-2">Ist</th><th className="px-3 py-2">Rest</th></tr></thead><tbody className="divide-y">{budgets.map(({budget,account})=>{const actual=fmt(account.id);const remaining=budget.plannedAmountCents-actual;return <tr key={budget.id}><td className="px-3 py-2">{account.accountNumber} · {account.name}</td><td className="px-3 py-2">{euro(budget.plannedAmountCents)}</td><td className="px-3 py-2">{euro(actual)}</td><td className={`px-3 py-2 font-semibold ${remaining<0?"text-red-700":""}`}>{euro(remaining)}</td></tr>;})}</tbody></table></div>:<p className="text-sm text-slate-500">Für dieses Jahr ist noch kein Budget erfasst.</p>}</section>;
}
