export const instant = false;
import { Suspense } from "react";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { tenantInvitations, tenantMemberships, users } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { ROLE_DEFINITIONS, type RoleKey } from "@/lib/rbac";
import { InviteMemberForm } from "@/components/team-management";
import {
  toggleMembershipStatusAction,
  updateMembershipRoleAction,
} from "@/app/actions/tenant";

async function TeamContent() {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) return null;

  if (!canAccessPermission(auth, "tenant.users:manage")) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        Du hast keine Berechtigung zur Verwaltung von Vorstands- und Fachrollen.
      </div>
    );
  }

  const tenantId = auth.activeTenant.id;

  const members = await db
    .select({
      membershipId: tenantMemberships.id,
      userId: users.id,
      fullName: users.fullName,
      email: users.email,
      roleKey: tenantMemberships.roleKey,
      status: tenantMemberships.status,
      lastLoginAt: users.lastLoginAt,
    })
    .from(tenantMemberships)
    .innerJoin(users, eq(tenantMemberships.userId, users.id))
    .where(eq(tenantMemberships.tenantId, tenantId))
    .orderBy(desc(tenantMemberships.createdAt));

  const openInvites = await db
    .select()
    .from(tenantInvitations)
    .where(
      and(
        eq(tenantInvitations.tenantId, tenantId),
        isNull(tenantInvitations.acceptedAt)
      )
    )
    .orderBy(desc(tenantInvitations.createdAt));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Vorstand, Fachrollen & Berechtigungen
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Strikte Rollentrennung: Fachrollen sehen nur ihre Aufgabenbereiche und
          haben keinen Zugriff auf Vereinskonten oder SEPA-Daten.
        </p>
      </div>

      <InviteMemberForm />

      {/* Aktive Zugänge */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Vereinszugänge ({members.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3">Name & E-Mail</th>
                <th className="px-6 py-3">Rolle</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Aktion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map((m) => (
                <tr key={m.membershipId}>
                  <td className="px-6 py-3.5">
                    <div className="font-medium text-slate-900">{m.fullName}</div>
                    <div className="text-xs text-slate-500">{m.email}</div>
                  </td>
                  <td className="px-6 py-3.5">
                    <form
                      action={updateMembershipRoleAction}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="hidden"
                        name="membershipId"
                        value={m.membershipId}
                      />
                      <select
                        name="roleKey"
                        defaultValue={m.roleKey}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        {(Object.keys(ROLE_DEFINITIONS) as RoleKey[]).map(
                          (key) => (
                            <option key={key} value={key}>
                              {ROLE_DEFINITIONS[key].label}
                            </option>
                          )
                        )}
                      </select>
                      <button
                        type="submit"
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Speichern
                      </button>
                    </form>
                  </td>
                  <td className="px-6 py-3.5">
                    <span
                      className={
                        m.status === "active"
                          ? "rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800"
                          : "rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                      }
                    >
                      {m.status === "active" ? "Aktiv" : "Deaktiviert"}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    {m.userId !== auth.user.id ? (
                      <form action={toggleMembershipStatusAction}>
                        <input
                          type="hidden"
                          name="membershipId"
                          value={m.membershipId}
                        />
                        <button
                          type="submit"
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          {m.status === "active" ? "Sperren" : "Aktivieren"}
                        </button>
                      </form>
                    ) : (
                      <span className="text-xs text-slate-400">Eigener Zugang</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {openInvites.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Offene Einladungen ({openInvites.length})
          </h2>
          <div className="mt-3 divide-y divide-slate-100 text-sm">
            {openInvites.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between py-2.5"
              >
                <div>
                  <span className="font-medium text-slate-900">{inv.email}</span>
                  <span className="ml-2 text-xs text-slate-500">
                    ({ROLE_DEFINITIONS[inv.roleKey]?.label ?? inv.roleKey})
                  </span>
                </div>
                <span className="text-xs text-slate-500">
                  Gültig bis {inv.expiresAt.toLocaleDateString("de-DE")}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Rollen-Referenz */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">
          Rollenübersicht im Gartenverein
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(Object.keys(ROLE_DEFINITIONS) as RoleKey[]).map((key) => {
            const role = ROLE_DEFINITIONS[key];
            return (
              <div
                key={key}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="text-sm font-semibold text-slate-900">
                  {role.label}
                </div>
                <p className="mt-1 text-xs text-slate-600">{role.description}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default function TeamPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Teamverwaltung wird geladen...
        </div>
      }
    >
      <TeamContent />
    </Suspense>
  );
}
