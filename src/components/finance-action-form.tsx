"use client";

import { useActionState } from "react";
import type { ActionState } from "@/app/actions/auth";

export function FinanceActionForm({ action, label, children, className }: { action: (previous: ActionState, data: FormData) => Promise<ActionState>; label: string; children: React.ReactNode; className?: string }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, {});
  return <form action={formAction} className={className}>
    {children}
    <button disabled={pending} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{pending ? "Speichern…" : label}</button>
    {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
    {state.success && <p role="status" className="text-sm text-emerald-700">{state.success}</p>}
  </form>;
}
