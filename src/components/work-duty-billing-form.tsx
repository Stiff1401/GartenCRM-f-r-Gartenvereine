"use client";

import { useActionState } from "react";
import type { ActionState } from "@/app/actions/auth";
import { createWorkDutyBillingRunAction } from "@/app/actions/operations";

export function WorkDutyBillingForm({ year }: { year: number }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createWorkDutyBillingRunAction, {});
  return <form action={action} className="space-y-2">
    <input type="hidden" name="billingYear" value={year}/>
    <p className="text-sm text-slate-600">Übernimmt offene Ersatzgeldbeträge aus bestätigten Stunden, Pflichtstundenregel und Befreiungen in einen prüfbaren Entwurf. Es wird keine Rechnung versandt.</p>
    <button disabled={pending} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{pending ? "Berechne…" : `Ersatzgeld ${year} übernehmen`}</button>
    {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
    {state.success && <p role="status" className="text-sm text-emerald-700">{state.success}</p>}
  </form>;
}
