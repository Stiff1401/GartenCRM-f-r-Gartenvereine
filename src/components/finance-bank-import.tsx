"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function FinanceBankImportForm({accounts}:{accounts:Array<{id:string;name:string}>}){
  const router=useRouter();const[busy,setBusy]=useState(false);const[message,setMessage]=useState("");
  async function submit(event:React.FormEvent<HTMLFormElement>){event.preventDefault();setBusy(true);setMessage("");try{const response=await fetch("/api/finance/bank-import",{method:"POST",body:new FormData(event.currentTarget)});const result=await response.json() as {error?:string;inserted?:number;matched?:number};if(!response.ok)throw new Error(result.error||"Import fehlgeschlagen.");setMessage(`${result.inserted} Umsätze importiert, ${result.matched} Rechnungen automatisch zugeordnet.`);event.currentTarget.reset();router.refresh();}catch(error){setMessage(error instanceof Error?error.message:"Import fehlgeschlagen.");}finally{setBusy(false);}}
  return <form onSubmit={submit} className="space-y-3 rounded-xl border bg-white p-5"><h2 className="font-semibold">Bankumsätze importieren</h2><p className="text-xs text-slate-500">CSV mit Datum/Buchungstag und Betrag oder CAMT.053 XML, maximal 5 MB.</p><select name="financialAccountId" required className="w-full rounded-lg border px-3 py-2 text-sm"><option value="">Ziel-Finanzkonto</option>{accounts.map(account=><option key={account.id} value={account.id}>{account.name}</option>)}</select><input name="file" type="file" accept=".csv,.xml,text/csv,application/xml" required className="w-full rounded-lg border px-3 py-2 text-sm"/><button disabled={busy||!accounts.length} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy?"Importiere…":"Umsätze importieren"}</button>{message&&<p role="status" className="text-sm text-slate-600">{message}</p>}</form>;
}
