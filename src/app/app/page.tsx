export const instant = false;
import { Suspense } from "react";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import {
  Building2,
  Calculator,
  CheckCircle2,
  Circle,
  Droplets,
  FileText,
  Hammer,
  Lock,
  MapPinned,
  Users,
} from "lucide-react";
import { db } from "@/db";
import { auditLogs, tenantMemberships, tenantSettings } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { ROLE_DEFINITIONS } from "@/lib/rbac";

async function DashboardContent() {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <p className="text-sm text-slate-600">
          Kein aktiver Verein zugeordnet.
        </p>
      </div>
    );
  }

  const tenantId = auth.activeTenant.id;
  const [settings] = await db
    .select()
    .from(tenantSettings)
    .where(eq(tenantSettings.tenantId, tenantId))
    .limit(1);

  const memberships = await db
    .select({ id: tenantMemberships.id })
    .from(tenantMemberships)
    .where(eq(tenantMemberships.tenantId, tenantId));

  const canAudit = canAccessPermission(auth, "audit:read");
  const recentAudit = canAudit
    ? await db
        .select()
        .from(auditLogs)
        .where(eq(auditLogs.tenantId, tenantId))
        .orderBy(desc(auditLogs.createdAt))
        .limit(5)
    : [];

  const checklist = [
    {
      label: "Vereinsanschrift & Registerdaten (VR) hinterlegen",
      done: Boolean(settings?.street && settings?.registryNumber),
      href: "/app/settings",
      allowed: canAccessPermission(auth, "tenant.settings:read"),
    },
    {
      label: "Kontenrahmen (SKR42/SKR49) & Gemeinnützigkeit konfigurieren",
      done: Boolean(settings?.taxNumber || settings?.exemptionNoticeDate),
      href: "/app/settings",
      allowed: canAccessPermission(auth, "tenant.settings:read"),
    },
    {
      label: "Vereins-IBAN & SEPA-Gläubiger-ID eintragen",
      done: Boolean(settings?.iban && settings?.creditorId),
      href: "/app/settings",
      allowed: canAccessPermission(auth, "tenant.settings:read"),
    },
    {
      label: "Vorstand & Fachrollen (Wasserwart, Fachberater, Obmann) einladen",
      done: memberships.length > 1,
      href: "/app/team",
      allowed: canAccessPermission(auth, "tenant.users:manage"),
    },
  ];

  const roleModules = [
    {
      title: "Anlagen, Parzellen & Lageplan",
      phase: "Phase 2",
      description:
        "Mehrere Gartenanlagen, Pachtzonen nach €/m², Parzellenstamm & klickbare Karte.",
      icon: MapPinned,
      visible: canAccessPermission(auth, "plots:read"),
    },
    {
      title: "Mitglieder, Verträge & Warteliste",
      phase: "Phase 2",
      description:
        "Gemeinsame Pächter, passive Mitglieder, Kautionen & CSV/Excel-Import.",
      icon: Users,
      visible:
        canAccessPermission(auth, "members:read_full") ||
        canAccessPermission(auth, "members:read_contact"),
    },
    {
      title: "Zähler, Ablesung & Schwundumlage",
      phase: "Phase 3",
      description:
        "Haupt-, Gemeinschafts- und Parzellenzähler, Wechselhistorie & mobile Ablesung.",
      icon: Droplets,
      visible: canAccessPermission(auth, "meters:read"),
    },
    {
      title: "Arbeitsstunden & Begehungen",
      phase: "Phase 3",
      description:
        "Pflichtstunden, Befreiungen, mobile Anwesenheitsliste, Mängelfotos & Schätzung.",
      icon: Hammer,
      visible:
        canAccessPermission(auth, "work_duties:read") ||
        canAccessPermission(auth, "inspections:read"),
    },
    {
      title: "Finanzen (SKR42/49), SEPA & GoBD",
      phase: "Phase 4",
      description:
        "4 steuerliche Sphären, EÜR, Spendenbescheinigungen, pain.008 & CAMT.053.",
      icon: Calculator,
      visible:
        canAccessPermission(auth, "finance.ledger:read") ||
        canAccessPermission(auth, "billing:read"),
    },
    {
      title: "Dokumentvorlagen & Sammel-PDF",
      phase: "Phase 5",
      description:
        "Platzhalter-Vorlagen, E-Mail-Versand & DIN-5008-Seriendruck nach Parzelle/PLZ.",
      icon: FileText,
      visible: canAccessPermission(auth, "documents:read"),
    },
  ];

  const roleMeta = auth.activeMembership
    ? ROLE_DEFINITIONS[auth.activeMembership.roleKey]
    : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-700">
            <Building2 className="h-4 w-4" />
            Mandanten-Workspace (Phase 1 aktiv)
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Willkommen, {auth.user.fullName}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {roleMeta
              ? `${roleMeta.label}: ${roleMeta.description}`
              : "Plattform-Inspektionsmodus mit Vollzugriff auf diesen Verein."}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-center">
            <div className="text-xs text-slate-500">Kontenrahmen</div>
            <div className="text-sm font-bold text-slate-900">
              {settings?.skrStandard ?? "SKR42"}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-center">
            <div className="text-xs text-slate-500">Teamzugänge</div>
            <div className="text-sm font-bold text-slate-900">
              {memberships.length}
            </div>
          </div>
        </div>
      </div>

      {/* Onboarding-Checkliste */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">
          Einrichtungs-Checkliste für deinen Verein
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {checklist.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3"
            >
              <div className="flex items-center gap-3">
                {item.done ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                ) : (
                  <Circle className="h-5 w-5 shrink-0 text-slate-300" />
                )}
                <span
                  className={
                    item.done
                      ? "text-sm font-medium text-slate-500 line-through"
                      : "text-sm font-medium text-slate-800"
                  }
                >
                  {item.label}
                </span>
              </div>
              {item.allowed && !item.done && (
                <Link
                  href={item.href}
                  className="shrink-0 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  Einrichten
                </Link>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Rollenbasierte Modul-Sichtbarkeit */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Für deine Rolle freigeschaltete Fachmodule
          </h2>
          <span className="text-xs text-slate-500">
            Gesperrte Bereiche (z. B. Bank/SEPA für Fachrollen) sind automatisch ausgeblendet
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {roleModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.title}
                className={
                  mod.visible
                    ? "rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
                    : "rounded-xl border border-dashed border-slate-200 bg-slate-100/70 p-5 opacity-65"
                }
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    {mod.visible ? (
                      <Icon className="h-4 w-4" />
                    ) : (
                      <Lock className="h-4 w-4 text-slate-400" />
                    )}
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                    {mod.visible ? mod.phase : "Kein Zugriff"}
                  </span>
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-900">
                  {mod.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {mod.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {canAudit && recentAudit.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Letzte GoBD-Protokolleinträge
            </h2>
            <Link
              href="/app/audit"
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              Alle anzeigen
            </Link>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {recentAudit.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-4 py-2.5 text-sm"
              >
                <div>
                  <p className="font-medium text-slate-800">{entry.summary}</p>
                  <p className="text-xs text-slate-500">
                    {entry.actorEmail ?? "System"} • {entry.entityType}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-slate-400">
                  {entry.createdAt.toLocaleString("de-DE")}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function AppDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Dashboard wird geladen...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
