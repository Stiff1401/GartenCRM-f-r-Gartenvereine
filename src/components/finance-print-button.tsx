"use client";
export function FinancePrintButton(){return <button type="button" onClick={()=>window.print()} className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold text-white print:hidden">Drucken / PDF speichern</button>;}
