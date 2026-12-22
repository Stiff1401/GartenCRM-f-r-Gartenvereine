import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import {
  CheckCircle2,
  Database,
  HardDrive,
  LogOut,
  Server,
  ShieldCheck,
  Sprout,
  XCircle,
} from "lucide-react";
import { checkDatabaseHealth, db } from "@/db";
import { platformBillingRecords, tenants } from "@/db/schema";
import { getCurrentAuth } from "@/lib/auth";
import { checkRedisHealth, checkS3Health } from "@/lib/infra";
import { logoutAction } from "@/app/actions/auth";
import {
  adminInspectTenantAction,
  adminMarkInvoicePaidAction,
  adminUpdateTenantAction,
} from "@/app/actions/admin";
import { AdminInvoiceForm } from "@/components/admin-invoice-form";

async function AdminContent() {
  const auth = await getCurrentAuth();
  if (!auth) redirect("/login");
  if (!auth.user.isSuperAdmin) redirect("/app");

  const [dbHealth, redisHealth, s3Health, allTenants, allInvoices] =
    await Promise.all([
      checkDatabaseHealth(),
      checkRedisHealth(),
      checkS3Health(),
      db.select().from(tenants).orderBy(desc(tenants.createdAt)),
      db
        .select({
          id: platformBillingRecords.id,
          invoiceNumber: platformBillingRecords.invoiceNumber,
          periodStart: platformBillingRecords.periodStart,
          periodEnd: platformBillingRecords.periodEnd,
          amountCents: platformBillingRecords.amountCents,
          status: platformBillingRecords.status,
          notes: platformBillingRecords.notes,
          tenantName: tenants.name,
        })
        .from(platformBillingRecords)
        .innerJoin(tenants, eq(platformBillingRecords.tenantId, tenants.id))
        .orderBy(desc(platformBillingRecords.createdAt))
        .limit(50),
    ]);

  const services = [
    { name: "PostgreSQL", icon: Database, status: dbHealth },
    { name: "Redis Queue", icon: Server, status: redisHealth },
    { name: "MinIO / S3 Storage", icon: HardDrive, status: s3Health },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-slate-900 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500 text-slate-950">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-sm font-bold">
                <span>GartenCRM Plattform-Betreiber</span>
              </div>
              <p className="text-xs text-slate-400">
                Mandanten-Freischaltung, Tarife & manuelle SaaS-Rechnungen
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/app"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Sprout className="h-3.5 w-3.5" />
              Vereinsansicht
            </Link>
            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                <LogOut className="h-3.5 w-3.5" />
                Abmelden
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        {/* System-Health */}
        <section className="grid gap-4 sm:grid-cols-3">
          {services.map((svc) => {
            const Icon = svc.icon;
            return (
              <div
                key={svc.name}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {svc.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {svc.status.ok
                        ? `Verbunden (${svc.status.latencyMs ?? 0} ms)`
                        : svc.status.error ?? "Nicht verbunden"}
                    </div>
                  </div>
                </div>
                {svc.status.ok ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                ) : (
                  <XCircle className="h-5 w-5 text-red-500" />
                )}
              </div>
            );
          })}
        </section>

        {/* Mandantenverwaltung */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Registrierte Gartenvereine ({allTenants.length})
            </h2>
          </div>

          <div className="divide-y divide-slate-100">
            {allTenants.map((tenant) => (
              <div key={tenant.id} className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-slate-900">
                        {tenant.name}
                      </h3>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                        {tenant.slug}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Billing-E-Mail: {tenant.billingEmail ?? "—"} • Erstellt:{" "}
                      {tenant.createdAt.toLocaleDateString("de-DE")}
                      {tenant.trialEndsAt &&
                        ` • Testphase bis: ${tenant.trialEndsAt.toLocaleDateString("de-DE")}`}
                    </p>
                  </div>

                  <form action={adminInspectTenantAction}>
                    <input type="hidden" name="tenantId" value={tenant.id} />
                    <button
                      type="submit"
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      In Verein wechseln
                    </button>
                  </form>
                </div>

                <form
                  action={adminUpdateTenantAction}
                  className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-6"
                >
                  <input type="hidden" name="tenantId" value={tenant.id} />
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Status
                    </label>
                    <select
                      name="status"
                      defaultValue={tenant.status}
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="trial">Testphase</option>
                      <option value="active">Aktiv (Freigeschaltet)</option>
                      <option value="suspended">Gesperrt</option>
                      <option value="cancelled">Gekündigt</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Tarif
                    </label>
                    <select
                      name="planTier"
                      defaultValue={tenant.planTier}
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="trial">Trial</option>
                      <option value="small">Small (bis 50)</option>
                      <option value="medium">Medium (bis 150)</option>
                      <option value="large">Large (bis 400)</option>
                      <option value="enterprise">Verband / Enterprise</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Max. Parzellen
                    </label>
                    <input
                      name="maxPlots"
                      type="number"
                      defaultValue={tenant.maxPlots}
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Monatspreis (Cent)
                    </label>
                    <input
                      name="monthlyPriceCents"
                      type="number"
                      defaultValue={tenant.monthlyPriceCents}
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Notiz
                    </label>
                    <input
                      name="billingNotes"
                      defaultValue={tenant.billingNotes ?? ""}
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="w-full rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      Übernehmen
                    </button>
                  </div>
                </form>
              </div>
            ))}
          </div>
        </section>

        {/* SaaS-Rechnungsstellung */}
        <AdminInvoiceForm
          tenants={allTenants.map((t) => ({
            id: t.id,
            name: t.name,
            monthlyPriceCents: t.monthlyPriceCents,
          }))}
        />

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Plattform-Rechnungen ({allInvoices.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Rechnungsnr.</th>
                  <th className="px-5 py-3">Verein</th>
                  <th className="px-5 py-3">Zeitraum</th>
                  <th className="px-5 py-3">Betrag</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aktion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allInvoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-5 py-3 text-slate-800">{inv.tenantName}</td>
                    <td className="px-5 py-3 text-xs text-slate-500">
                      {inv.periodStart} bis {inv.periodEnd}
                    </td>
                    <td className="px-5 py-3 font-medium text-slate-900">
                      {(inv.amountCents / 100).toFixed(2)} €
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={
                          inv.status === "paid"
                            ? "rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800"
                            : "rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800"
                        }
                      >
                        {inv.status === "paid" ? "Bezahlt" : inv.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      {inv.status !== "paid" && (
                        <form action={adminMarkInvoicePaidAction}>
                          <input type="hidden" name="invoiceId" value={inv.id} />
                          <button
                            type="submit"
                            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Als bezahlt markieren
                          </button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
          Betreiber-Cockpit wird geladen...
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
