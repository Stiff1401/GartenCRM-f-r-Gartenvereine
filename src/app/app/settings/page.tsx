export const instant = false;
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { tenantSettings } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { TenantSettingsForm } from "@/components/tenant-settings-form";

async function SettingsContent() {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) {
    return null;
  }

  if (!canAccessPermission(auth, "tenant.settings:read")) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        Du hast keine Berechtigung, die Vereinseinstellungen einzusehen.
      </div>
    );
  }

  const [settings] = await db
    .select()
    .from(tenantSettings)
    .where(eq(tenantSettings.tenantId, auth.activeTenant.id))
    .limit(1);

  const canEdit = canAccessPermission(auth, "tenant.settings:write");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Vereinseinstellungen & Branding
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Mandantenspezifische Stammdaten, Freistellungsbescheid, Bankverbindung,
          SKR-Standard und SMTP-Konfiguration.
        </p>
      </div>

      <TenantSettingsForm
        canEdit={canEdit}
        values={{
          shortName: auth.activeTenant.shortName ?? "",
          legalName: settings?.legalName ?? auth.activeTenant.name,
          registryCourt: settings?.registryCourt ?? "",
          registryNumber: settings?.registryNumber ?? "",
          taxNumber: settings?.taxNumber ?? "",
          exemptionNoticeDate: settings?.exemptionNoticeDate ?? "",
          exemptionNoticeAuthority: settings?.exemptionNoticeAuthority ?? "",
          exemptionNoticePurpose: settings?.exemptionNoticePurpose ?? "",
          creditorId: settings?.creditorId ?? "",
          bankName: settings?.bankName ?? "",
          iban: settings?.iban ?? "",
          bic: settings?.bic ?? "",
          skrStandard: settings?.skrStandard ?? "SKR42",
          street: settings?.street ?? "",
          postalCode: settings?.postalCode ?? "",
          city: settings?.city ?? "",
          contactEmail: settings?.contactEmail ?? "",
          phone: settings?.phone ?? "",
          website: settings?.website ?? "",
          logoUrl: settings?.logoUrl ?? "",
          letterheadFooter: settings?.letterheadFooter ?? "",
          smtpHost: settings?.smtpHost ?? "",
          smtpPort: settings?.smtpPort ?? 587,
          smtpUser: settings?.smtpUser ?? "",
          smtpPasswordSet: Boolean(settings?.smtpPasswordEncrypted),
          smtpFromEmail: settings?.smtpFromEmail ?? "",
          smtpFromName: settings?.smtpFromName ?? "",
        }}
      />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Einstellungen werden geladen...
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
