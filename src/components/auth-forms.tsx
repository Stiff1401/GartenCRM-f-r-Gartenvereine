"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, Loader2 } from "lucide-react";
import {
  loginAction,
  registerTrialTenantAction,
  type ActionState,
} from "@/app/actions/auth";
import { acceptInvitationAction } from "@/app/actions/tenant";

const initialState: ActionState = {};

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, initialState);

  return (
    <form action={action} className="space-y-4">
      {state.error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      <div>
        <label
          htmlFor="email"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          E-Mail-Adresse
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="vorstand@mein-gartenverein.de"
          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
        />
      </div>

      <div>
        <label
          htmlFor="password"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Passwort
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          placeholder="••••••••"
          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        Anmelden
      </button>

      <p className="text-center text-sm text-slate-600">
        Noch kein Verein registriert?{" "}
        <Link
          href="/register"
          className="font-medium text-emerald-700 hover:text-emerald-800 hover:underline"
        >
          30 Tage kostenlos testen
        </Link>
      </p>
    </form>
  );
}

export function RegisterTrialForm() {
  const [state, action, pending] = useActionState(
    registerTrialTenantAction,
    initialState
  );

  return (
    <form action={action} className="space-y-4">
      {state.error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label
            htmlFor="clubName"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Name des Gartenvereins
          </label>
          <input
            id="clubName"
            name="clubName"
            type="text"
            required
            placeholder="z. B. Kleingartenverein Sonnenschein e.V."
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="city"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Ort / Stadt
          </label>
          <input
            id="city"
            name="city"
            type="text"
            required
            placeholder="z. B. Dresden"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="estimatedPlots"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Anzahl Parzellen (ca.)
          </label>
          <input
            id="estimatedPlots"
            name="estimatedPlots"
            type="number"
            min={5}
            max={5000}
            defaultValue={60}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="skrStandard"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Kontenrahmen für die EÜR
          </label>
          <select
            id="skrStandard"
            name="skrStandard"
            defaultValue="SKR42"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          >
            <option value="SKR42">SKR42 (aktueller DATEV-Vereinsstandard)</option>
            <option value="SKR49">SKR49 (Bestandsvereine)</option>
          </select>
        </div>

        <div className="sm:col-span-2 border-t border-slate-200 pt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Zugang für Hauptadministrator (Vorstand)
          </p>
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="fullName"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Vor- und Nachname
          </label>
          <input
            id="fullName"
            name="fullName"
            type="text"
            required
            placeholder="Max Mustermann"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="reg-email"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            E-Mail-Adresse
          </label>
          <input
            id="reg-email"
            name="email"
            type="email"
            required
            placeholder="vorstand@verein.de"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="reg-password"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Passwort (min. 8 Zeichen)
          </label>
          <input
            id="reg-password"
            name="password"
            type="password"
            required
            minLength={8}
            placeholder="••••••••"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        30-Tage-Testphase sofort starten
      </button>

      <p className="text-center text-sm text-slate-600">
        Bereits registriert?{" "}
        <Link
          href="/login"
          className="font-medium text-emerald-700 hover:text-emerald-800 hover:underline"
        >
          Zum Login
        </Link>
      </p>
    </form>
  );
}

export function AcceptInviteForm({
  token,
  email,
  existingUser,
}: {
  token: string;
  email: string;
  existingUser: boolean;
}) {
  const [state, action, pending] = useActionState(
    acceptInvitationAction,
    initialState
  );

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      {state.error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      <div className="rounded-lg bg-slate-100 px-3.5 py-2.5 text-sm text-slate-700">
        Eingeladene E-Mail: <strong>{email}</strong>
      </div>

      {!existingUser && (
        <>
          <div>
            <label
              htmlFor="invite-name"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Vor- und Nachname
            </label>
            <input
              id="invite-name"
              name="fullName"
              type="text"
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
          <div>
            <label
              htmlFor="invite-password"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Passwort festlegen (min. 8 Zeichen)
            </label>
            <input
              id="invite-password"
              name="password"
              type="password"
              required
              minLength={8}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
        </>
      )}

      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 disabled:opacity-60"
      >
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        Einladung annehmen & beitreten
      </button>
    </form>
  );
}
