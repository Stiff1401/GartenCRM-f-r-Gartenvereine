import { Suspense } from "react";
import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { Sprout } from "lucide-react";
import { db } from "@/db";
import { tenantInvitations, tenants, users } from "@/db/schema";
import { hashToken } from "@/lib/crypto";
import { ROLE_DEFINITIONS } from "@/lib/rbac";
import { AcceptInviteForm } from "@/components/auth-forms";

async function InviteResolver({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const [invite] = await db
    .select({
      id: tenantInvitations.id,
      email: tenantInvitations.email,
      roleKey: tenantInvitations.roleKey,
      expiresAt: tenantInvitations.expiresAt,
      tenantName: tenants.name,
    })
    .from(tenantInvitations)
    .innerJoin(tenants, eq(tenantInvitations.tenantId, tenants.id))
    .where(
      and(
        eq(tenantInvitations.tokenHash, hashToken(token)),
        isNull(tenantInvitations.acceptedAt)
      )
    )
    .limit(1);

  if (!invite || invite.expiresAt < new Date()) {
    return (
      <div className="space-y-4 text-center">
        <h2 className="text-lg font-semibold text-slate-900">
          Einladung ungültig oder abgelaufen
        </h2>
        <p className="text-sm text-slate-600">
          Bitte fordere beim Vorstand deines Vereins einen neuen Einladungslink an.
        </p>
        <Link
          href="/login"
          className="inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
        >
          Zum Login
        </Link>
      </div>
    );
  }

  const [existingUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, invite.email))
    .limit(1);

  const roleLabel = ROLE_DEFINITIONS[invite.roleKey]?.label ?? invite.roleKey;

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
          Vereins-Einladung
        </p>
        <h2 className="mt-1 text-xl font-bold text-slate-900">
          {invite.tenantName}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Du wurdest eingeladen für die Rolle: <strong>{roleLabel}</strong>
        </p>
      </div>
      <AcceptInviteForm
        token={token}
        email={invite.email}
        existingUser={Boolean(existingUser)}
      />
    </div>
  );
}

export default function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <Sprout className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold text-slate-900">GartenCRM</span>
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <Suspense
            fallback={
              <div className="py-8 text-center text-sm text-slate-500">
                Einladung wird geprüft...
              </div>
            }
          >
            <InviteResolver params={params} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
