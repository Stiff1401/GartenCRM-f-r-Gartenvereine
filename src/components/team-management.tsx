"use client";

import { useActionState, useState } from "react";
import { AlertCircle, Check, CheckCircle2, Copy, Loader2, UserPlus } from "lucide-react";
import {
  createInvitationAction,
  type InviteActionState,
} from "@/app/actions/tenant";
import { ROLE_DEFINITIONS, type RoleKey } from "@/lib/rbac";

const initialState: InviteActionState = {};

export function InviteMemberForm() {
  const [state, action, pending] = useActionState(
    createInvitationAction,
    initialState
  );
  const [copied, setCopied] = useState(false);

  async function copyLink(url: string) {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <form
      action={action}
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div className="flex items-center gap-2">
        <UserPlus className="h-5 w-5 text-emerald-700" />
        <h2 className="text-base font-semibold text-slate-900">
          Vorstand oder Fachrolle einladen
        </h2>
      </div>
      <p className="mt-1 text-sm text-slate-500">
        Erzeugt einen 7 Tage gültigen Einladungslink für das jeweilige Vereinsamt.
      </p>

      {state.error && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      {state.success && (
        <div className="mt-4 space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{state.success}</span>
          </div>
          {state.inviteUrl && (
            <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-white px-2.5 py-1.5 text-xs text-slate-700">
              <code className="flex-1 truncate font-mono">{state.inviteUrl}</code>
              <button
                type="button"
                onClick={() => copyLink(state.inviteUrl!)}
                className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1 font-medium text-slate-700 hover:bg-slate-200"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    Kopiert
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Link kopieren
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-1">
          <label className="mb-1 block text-xs font-medium text-slate-600">
            E-Mail-Adresse
          </label>
          <input
            name="email"
            type="email"
            required
            placeholder="name@verein.de"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-1">
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Vereinsrolle
          </label>
          <select
            name="roleKey"
            defaultValue="utility_warden"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {(Object.keys(ROLE_DEFINITIONS) as RoleKey[]).map((key) => (
              <option key={key} value={key}>
                {ROLE_DEFINITIONS[key].label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            disabled={pending}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
          >
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            Einladung erstellen
          </button>
        </div>
      </div>
    </form>
  );
}
