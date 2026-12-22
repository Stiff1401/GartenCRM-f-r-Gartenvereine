import { Suspense } from "react";
import { redirect } from "next/navigation";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { ROLE_DEFINITIONS } from "@/lib/rbac";
import { AppShell, type NavItem } from "@/components/app-shell";

async function AuthenticatedAppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getCurrentAuth();
  if (!auth) {
    redirect("/login");
  }

  if (!auth.activeTenant && auth.user.isSuperAdmin) {
    redirect("/admin");
  }

  const navItems: NavItem[] = [
    { href: "/app", label: "Übersicht", icon: "dashboard" },
  ];

  if (canAccessPermission(auth, "tenant.settings:read")) {
    navItems.push({
      href: "/app/settings",
      label: "Vereinseinstellungen",
      icon: "settings",
    });
  }

  if (canAccessPermission(auth, "tenant.users:manage")) {
    navItems.push({
      href: "/app/team",
      label: "Vorstand & Rollen",
      icon: "team",
    });
  }

  if (canAccessPermission(auth, "facilities:read")) {
    navItems.push({ href: "/app/facilities", label: "Anlagen & Lageplan", icon: "facilities" });
  }
  if (canAccessPermission(auth, "plots:read")) {
    navItems.push({ href: "/app/plots", label: "Parzellen", icon: "plots" });
  }
  if (canAccessPermission(auth, "members:read_full") || canAccessPermission(auth, "members:read_contact")) {
    navItems.push({ href: "/app/members", label: "Mitglieder", icon: "members" });
  }
  if (canAccessPermission(auth, "leases:read")) {
    navItems.push({ href: "/app/leases", label: "Verträge & Warteliste", icon: "leases" });
  }
  if (canAccessPermission(auth, "meters:read")) {
    navItems.push({ href: "/app/meters", label: "Zähler & Ablesung", icon: "meters" });
  }
  if (canAccessPermission(auth, "work_duties:read")) {
    navItems.push({ href: "/app/work", label: "Arbeitsstunden", icon: "work" });
  }
  if (canAccessPermission(auth, "inspections:read")) {
    navItems.push({ href: "/app/inspections", label: "Begehungen & Mängel", icon: "inspections" });
  }
  if (canAccessPermission(auth, "finance.ledger:read")) {
    navItems.push({ href: "/app/finance", label: "Finanzen & EÜR", icon: "finance" });
  }

  if (canAccessPermission(auth, "documents:read")) {
    navItems.push({ href: "/app/documents", label: "Dokumente & Versand", icon: "documents" });
  }
  if (canAccessPermission(auth, "calendar:manage")) {
    navItems.push({ href: "/app/calendar", label: "Vereinskalender", icon: "calendar" });
  }
  if (canAccessPermission(auth, "gdpr:manage")) {
    navItems.push({ href: "/app/privacy", label: "DSGVO-Werkzeuge", icon: "audit" });
  }
  navItems.push({ href: "/app/doku", label: "Anleitungen", icon: "documents" });
  if (canAccessPermission(auth, "portal:self_service")) {
    navItems.push({ href: "/app/portal", label: "Mein Vereinsbereich", icon: "members" });
  }

  if (canAccessPermission(auth, "audit:read")) {
    navItems.push({
      href: "/app/audit",
      label: "GoBD Audit-Log",
      icon: "audit",
    });
  }

  const roleLabel = auth.activeMembership
    ? ROLE_DEFINITIONS[auth.activeMembership.roleKey]?.label ??
      auth.activeMembership.roleKey
    : auth.user.isSuperAdmin
      ? "Plattform-Admin (Inspektion)"
      : "Mitglied";

  const trialDaysLeft = auth.trialDaysLeft;

  return (
    <AppShell
      user={{
        fullName: auth.user.fullName,
        email: auth.user.email,
        isSuperAdmin: auth.user.isSuperAdmin,
      }}
      activeTenant={
        auth.activeTenant
          ? {
              id: auth.activeTenant.id,
              name: auth.activeTenant.name,
              shortName: auth.activeTenant.shortName,
              status: auth.activeTenant.status,
              planTier: auth.activeTenant.planTier,
              maxPlots: auth.activeTenant.maxPlots,
              trialDaysLeft,
            }
          : null
      }
      roleLabel={roleLabel}
      tenants={auth.memberships.map((m) => ({
        id: m.tenant.id,
        name: m.tenant.name,
      }))}
      navItems={navItems}
    >
      {children}
    </AppShell>
  );
}

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
          Vereinsbereich wird geladen...
        </div>
      }
    >
      <AuthenticatedAppShell>{children}</AuthenticatedAppShell>
    </Suspense>
  );
}
