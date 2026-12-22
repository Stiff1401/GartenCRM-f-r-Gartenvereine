"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  MapPinned,
  Sprout as PlotIcon,
  Droplets,
  Hammer,
  ClipboardCheck,
  Calculator,
  CalendarDays,
  ClipboardList,
  Files,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Sprout,
  Users,
  X,
} from "lucide-react";
import { logoutAction, switchTenantAction } from "@/app/actions/auth";
import { cn } from "@/lib/cn";

export interface NavItem {
  href: string;
  label: string;
  icon: "dashboard" | "settings" | "team" | "audit" | "facilities" | "plots" | "members" | "leases" | "meters" | "work" | "inspections" | "finance" | "documents" | "calendar";
}

export interface AppShellProps {
  user: {
    fullName: string;
    email: string;
    isSuperAdmin: boolean;
  };
  activeTenant: {
    id: string;
    name: string;
    shortName: string | null;
    status: string;
    planTier: string;
    maxPlots: number;
    trialDaysLeft: number | null;
  } | null;
  roleLabel: string;
  tenants: Array<{ id: string; name: string }>;
  navItems: NavItem[];
  children: React.ReactNode;
}

const ICONS = {
  dashboard: LayoutDashboard,
  settings: Settings,
  team: Users,
  audit: ClipboardList,
  facilities: Building2,
  plots: PlotIcon,
  members: Users,
  leases: MapPinned,
  meters: Droplets,
  work: Hammer,
  inspections: ClipboardCheck,
  finance: Calculator,
  documents: Files,
  calendar: CalendarDays,
};

const STATUS_BADGES: Record<string, { label: string; className: string }> = {
  trial: {
    label: "Testphase",
    className: "bg-amber-100 text-amber-800 border-amber-200",
  },
  active: {
    label: "Aktiv",
    className: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  suspended: {
    label: "Gesperrt",
    className: "bg-red-100 text-red-800 border-red-200",
  },
  cancelled: {
    label: "Gekündigt",
    className: "bg-slate-200 text-slate-700 border-slate-300",
  },
};

export function AppShell({
  user,
  activeTenant,
  roleLabel,
  tenants,
  navItems,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const statusMeta = activeTenant
    ? STATUS_BADGES[activeTenant.status] ?? STATUS_BADGES.trial
    : null;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <Link href="/app" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <Sprout className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">
              GartenCRM
            </div>
            <div className="text-[11px] text-slate-400">Vereinsverwaltung</div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
          aria-label="Menü schließen"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {activeTenant && (
        <div className="border-b border-slate-800 px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Aktiver Verein
          </div>
          {tenants.length > 1 ? (
            <form action={switchTenantAction} className="mt-1.5 flex gap-1.5">
              <select
                name="tenantId"
                defaultValue={activeTenant.id}
                onChange={(e) => e.currentTarget.form?.requestSubmit()}
                className="w-full rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-white outline-none focus:border-emerald-500"
              >
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </form>
          ) : (
            <div className="mt-1 flex items-center gap-2 text-sm font-semibold text-white">
              <Building2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span className="truncate">
                {activeTenant.shortName || activeTenant.name}
              </span>
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {statusMeta && (
              <span
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[11px] font-medium",
                  statusMeta.className
                )}
              >
                {statusMeta.label}
              </span>
            )}
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
              {roleLabel}
            </span>
          </div>
        </div>
      )}

      <nav className="flex-1 space-y-1 px-3 py-4">
        {navItems.map((item) => {
          const Icon = ICONS[item.icon];
          const active =
            item.href === "/app"
              ? pathname === "/app"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                active
                  ? "bg-emerald-600/20 text-emerald-300"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}

        {user.isSuperAdmin && (
          <div className="pt-4">
            <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Plattform
            </div>
            <Link
              href="/admin"
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-amber-300 hover:bg-slate-800"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Betreiber-Cockpit</span>
            </Link>
          </div>
        )}
      </nav>

      <div className="border-t border-slate-800 p-4">
        <div className="mb-3">
          <div className="truncate text-sm font-medium text-white">
            {user.fullName}
          </div>
          <div className="truncate text-xs text-slate-400">{user.email}</div>
        </div>
        <form action={logoutAction}>
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Abmelden
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Menü öffnen"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {activeTenant?.name ?? "Kein aktiver Verein"}
              </p>
              {activeTenant && (
                <p className="text-xs text-slate-500">
                  Tarif: <span className="uppercase">{activeTenant.planTier}</span>{" "}
                  • Max. {activeTenant.maxPlots} Parzellen
                </p>
              )}
            </div>
          </div>

          {activeTenant?.status === "trial" &&
            activeTenant.trialDaysLeft !== null && (
              <div className="hidden rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 sm:block">
                Testphase: noch {Math.max(0, activeTenant.trialDaysLeft)} Tage
              </div>
            )}
        </header>

        {activeTenant?.status === "suspended" && (
          <div className="border-b border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 lg:px-8">
            Dieser Vereinszugang ist aktuell gesperrt. Bitte wende dich an den
            Plattform-Betreiber.
          </div>
        )}

        <main className="flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
