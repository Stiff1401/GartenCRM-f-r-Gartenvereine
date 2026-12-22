"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Save } from "lucide-react";
import { updateTenantSettingsAction } from "@/app/actions/tenant";
import type { ActionState } from "@/app/actions/auth";

export interface TenantSettingsFormValues {
  shortName: string;
  legalName: string;
  registryCourt: string;
  registryNumber: string;
  taxNumber: string;
  exemptionNoticeDate: string;
  exemptionNoticeAuthority: string;
  exemptionNoticePurpose: string;
  creditorId: string;
  bankName: string;
  iban: string;
  bic: string;
  skrStandard: "SKR42" | "SKR49";
  street: string;
  postalCode: string;
  city: string;
  contactEmail: string;
  phone: string;
  website: string;
  logoUrl: string;
  letterheadFooter: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPasswordSet: boolean;
  smtpFromEmail: string;
  smtpFromName: string;
}

const initialState: ActionState = {};

export function TenantSettingsForm({
  values,
  canEdit,
}: {
  values: TenantSettingsFormValues;
  canEdit: boolean;
}) {
  const [state, action, pending] = useActionState(
    updateTenantSettingsAction,
    initialState
  );

  return (
    <form action={action} className="space-y-6">
      {state.error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}
      {state.success && (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.success}</span>
        </div>
      )}

      {/* Sektion 1: Vereinsstammdaten */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">
          Vereinsstammdaten & Anschrift
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Erscheint im Briefkopf von Bescheiden, Pachtverträgen und DIN-5008-Serienbriefen.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Offizieller Vereinsname *
            </label>
            <input
              name="legalName"
              required
              disabled={!canEdit}
              defaultValue={values.legalName}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Kurzname (für Navigation)
            </label>
            <input
              name="shortName"
              disabled={!canEdit}
              defaultValue={values.shortName}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Straße & Hausnummer
            </label>
            <input
              name="street"
              disabled={!canEdit}
              defaultValue={values.street}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              PLZ
            </label>
            <input
              name="postalCode"
              disabled={!canEdit}
              defaultValue={values.postalCode}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Ort
            </label>
            <input
              name="city"
              disabled={!canEdit}
              defaultValue={values.city}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Kontakt-E-Mail
            </label>
            <input
              name="contactEmail"
              type="email"
              disabled={!canEdit}
              defaultValue={values.contactEmail}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Telefon / Website
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                name="phone"
                placeholder="Telefon"
                disabled={!canEdit}
                defaultValue={values.phone}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
              <input
                name="website"
                placeholder="https://..."
                disabled={!canEdit}
                defaultValue={values.website}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Sektion 2: Register, Gemeinnützigkeit & SKR */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">
          Register, Gemeinnützigkeit & Buchhaltung
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Basis für Spendenbescheinigungen (BMF-Muster), SEPA-Einzug und die EÜR nach SKR42/SKR49.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Vereinsregister / Amtsgericht
            </label>
            <input
              name="registryCourt"
              placeholder="Amtsgericht ..."
              disabled={!canEdit}
              defaultValue={values.registryCourt}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Registernummer (VR)
            </label>
            <input
              name="registryNumber"
              placeholder="VR 12345"
              disabled={!canEdit}
              defaultValue={values.registryNumber}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Steuernummer
            </label>
            <input
              name="taxNumber"
              disabled={!canEdit}
              defaultValue={values.taxNumber}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Kontenrahmen-Standard
            </label>
            <select
              name="skrStandard"
              disabled={!canEdit}
              defaultValue={values.skrStandard}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm disabled:bg-slate-100"
            >
              <option value="SKR42">SKR42 (DATEV-Standard ab 2023/2025)</option>
              <option value="SKR49">SKR49 (Bestandsvereine)</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Finanzamt (Freistellungsbescheid)
            </label>
            <input
              name="exemptionNoticeAuthority"
              disabled={!canEdit}
              defaultValue={values.exemptionNoticeAuthority}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Datum Freistellungsbescheid
            </label>
            <input
              name="exemptionNoticeDate"
              type="date"
              disabled={!canEdit}
              defaultValue={values.exemptionNoticeDate}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Steuerbegünstigter Zweck laut Freistellungsbescheid
            </label>
            <input
              name="exemptionNoticePurpose"
              maxLength={500}
              placeholder="z. B. Förderung des Kleingartenwesens"
              disabled={!canEdit}
              defaultValue={values.exemptionNoticePurpose}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              SEPA-Gläubiger-ID
            </label>
            <input
              name="creditorId"
              placeholder="DE98ZZZ09999999999"
              disabled={!canEdit}
              defaultValue={values.creditorId}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Bankname
            </label>
            <input
              name="bankName"
              disabled={!canEdit}
              defaultValue={values.bankName}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Vereins-IBAN
            </label>
            <input
              name="iban"
              disabled={!canEdit}
              defaultValue={values.iban}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              BIC
            </label>
            <input
              name="bic"
              disabled={!canEdit}
              defaultValue={values.bic}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono disabled:bg-slate-100"
            />
          </div>
        </div>
      </section>

      {/* Sektion 3: Branding & eigener E-Mail-Versand */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">
          Branding & eigener SMTP-Versand
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          SMTP-Passwörter werden AES-256-GCM-verschlüsselt abgelegt und niemals im Klartext zurückgesendet.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Logo-URL
            </label>
            <input
              name="logoUrl"
              placeholder="https://..."
              disabled={!canEdit}
              defaultValue={values.logoUrl}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Briefkopf-Fußzeile
            </label>
            <input
              name="letterheadFooter"
              disabled={!canEdit}
              defaultValue={values.letterheadFooter}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              SMTP-Host
            </label>
            <input
              name="smtpHost"
              placeholder="smtp.verein.de"
              disabled={!canEdit}
              defaultValue={values.smtpHost}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              SMTP-Port
            </label>
            <input
              name="smtpPort"
              type="number"
              disabled={!canEdit}
              defaultValue={values.smtpPort}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              SMTP-Benutzername
            </label>
            <input
              name="smtpUser"
              disabled={!canEdit}
              defaultValue={values.smtpUser}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              SMTP-Passwort{" "}
              {values.smtpPasswordSet && (
                <span className="ml-1 text-xs font-normal text-emerald-700">
                  (verschlüsselt hinterlegt)
                </span>
              )}
            </label>
            <input
              name="smtpPassword"
              type="password"
              disabled={!canEdit}
              placeholder={
                values.smtpPasswordSet
                  ? "Leer lassen, um bisheriges Passwort zu behalten"
                  : "Neues SMTP-Passwort"
              }
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Absender-E-Mail
            </label>
            <input
              name="smtpFromEmail"
              type="email"
              disabled={!canEdit}
              defaultValue={values.smtpFromEmail}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Absender-Anzeigename
            </label>
            <input
              name="smtpFromName"
              disabled={!canEdit}
              defaultValue={values.smtpFromName}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
        </div>
      </section>

      {canEdit && (
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 disabled:opacity-60"
          >
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Einstellungen speichern
          </button>
        </div>
      )}
    </form>
  );
}
