"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2, FilePlus2, Loader2 } from "lucide-react";
import { adminCreatePlatformInvoiceAction } from "@/app/actions/admin";
import type { ActionState } from "@/app/actions/auth";

const initialState: ActionState = {};

export function AdminInvoiceForm({
  tenants,
}: {
  tenants: Array<{ id: string; name: string; monthlyPriceCents: number }>;
}) {
  const [state, action, pending] = useActionState(
    adminCreatePlatformInvoiceAction,
    initialState
  );

  return (
    <form
      action={action}
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div className="flex items-center gap-2">
        <FilePlus2 className="h-5 w-5 text-emerald-700" />
        <h2 className="text-base font-semibold text-slate-900">
          Manuelle SaaS-Rechnung anlegen
        </h2>
      </div>

      {state.error && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}
      {state.success && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{state.success}</span>
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-6">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Verein
          </label>
          <select
            name="tenantId"
            required
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Rechnungsnr.
          </label>
          <input
            name="invoiceNumber"
            required
            placeholder="SAAS-2026-0002"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Von
          </label>
          <input
            name="periodStart"
            type="date"
            required
            defaultValue="2026-01-01"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Bis
          </label>
          <input
            name="periodEnd"
            type="date"
            required
            defaultValue="2026-12-31"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Betrag (€)
          </label>
          <input
            name="amountEuro"
            type="number"
            step="0.01"
            min="0"
            required
            defaultValue="588.00"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-4">
          <input
            name="notes"
            placeholder="Optionale Notiz (z. B. Tarif Medium inkl. Testphase-Anrechnung)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={pending || tenants.length === 0}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            Rechnung verbuchen
          </button>
        </div>
      </div>
    </form>
  );
}
