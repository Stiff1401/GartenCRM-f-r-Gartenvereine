import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import {
  sessions,
  tenantMemberships,
  tenants,
  users,
  type Tenant,
  type User,
} from "@/db/schema";
import { generateOpaqueToken, hashToken } from "@/lib/crypto";
import { hasPermission, type Permission, type RoleKey } from "@/lib/rbac";

export const SESSION_COOKIE_NAME = "garten_crm_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 Tage

export interface MembershipWithTenant {
  membershipId: string;
  tenantId: string;
  roleKey: RoleKey;
  customPermissions: string[] | null;
  status: "active" | "invited" | "disabled";
  tenant: Tenant;
}

export interface AuthContext {
  sessionId: string;
  user: Pick<User, "id" | "email" | "fullName" | "isSuperAdmin" | "isActive">;
  memberships: MembershipWithTenant[];
  activeTenant: Tenant | null;
  activeMembership: MembershipWithTenant | null;
  trialDaysLeft: number | null;
}

export async function createSession(
  userId: string,
  activeTenantId: string | null = null
): Promise<string> {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const hdrs = await headers();
  const ipAddress =
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    hdrs.get("x-real-ip") ??
    null;
  const userAgent = hdrs.get("user-agent") ?? null;

  await db.insert(sessions).values({
    userId,
    activeTenantId,
    tokenHash,
    expiresAt,
    ipAddress,
    userAgent,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return rawToken;
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(rawToken)));
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentAuth(): Promise<AuthContext | null> {
  // Markiert die Anfrage als dynamisch: Die Session-Gültigkeit darf nie mit einem
  // zur Build-Zeit eingefrorenen Zeitpunkt geprüft werden.
  await connection();
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const now = new Date();

  const [sessionRow] = await db
    .select({
      sessionId: sessions.id,
      activeTenantId: sessions.activeTenantId,
      userId: users.id,
      email: users.email,
      fullName: users.fullName,
      isSuperAdmin: users.isSuperAdmin,
      isActive: users.isActive,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);

  if (!sessionRow || !sessionRow.isActive) {
    return null;
  }

  const membershipRows = await db
    .select({
      membershipId: tenantMemberships.id,
      tenantId: tenantMemberships.tenantId,
      roleKey: tenantMemberships.roleKey,
      customPermissions: tenantMemberships.customPermissions,
      status: tenantMemberships.status,
      tenant: tenants,
    })
    .from(tenantMemberships)
    .innerJoin(tenants, eq(tenantMemberships.tenantId, tenants.id))
    .where(
      and(
        eq(tenantMemberships.userId, sessionRow.userId),
        eq(tenantMemberships.status, "active")
      )
    );

  const memberships: MembershipWithTenant[] = membershipRows.map((row) => ({
    membershipId: row.membershipId,
    tenantId: row.tenantId,
    roleKey: row.roleKey,
    customPermissions: row.customPermissions,
    status: row.status,
    tenant: row.tenant,
  }));

  let activeMembership: MembershipWithTenant | null =
    memberships.find((m) => m.tenantId === sessionRow.activeTenantId) ??
    memberships[0] ??
    null;

  let activeTenant: Tenant | null = activeMembership?.tenant ?? null;

  // Super-Admin kann auch direkt einen Verein ohne eigene Membership inspizieren
  if (!activeTenant && sessionRow.isSuperAdmin && sessionRow.activeTenantId) {
    const [inspectedTenant] = await db
      .select()
      .from(tenants)
      .where(eq(tenants.id, sessionRow.activeTenantId))
      .limit(1);
    if (inspectedTenant) {
      activeTenant = inspectedTenant;
      activeMembership = null;
    }
  }

  const trialDaysLeft = activeTenant?.trialEndsAt
    ? Math.ceil(
        (activeTenant.trialEndsAt.getTime() - now.getTime()) /
          (1000 * 60 * 60 * 24)
      )
    : null;

  return {
    sessionId: sessionRow.sessionId,
    user: {
      id: sessionRow.userId,
      email: sessionRow.email,
      fullName: sessionRow.fullName,
      isSuperAdmin: sessionRow.isSuperAdmin,
      isActive: sessionRow.isActive,
    },
    memberships,
    activeTenant,
    activeMembership,
    trialDaysLeft,
  };
}

export async function switchSessionTenant(
  sessionId: string,
  userId: string,
  isSuperAdmin: boolean,
  targetTenantId: string
): Promise<boolean> {
  if (!isSuperAdmin) {
    const [membership] = await db
      .select({ id: tenantMemberships.id })
      .from(tenantMemberships)
      .where(
        and(
          eq(tenantMemberships.userId, userId),
          eq(tenantMemberships.tenantId, targetTenantId),
          eq(tenantMemberships.status, "active")
        )
      )
      .limit(1);
    if (!membership) return false;
  }

  await db
    .update(sessions)
    .set({ activeTenantId: targetTenantId })
    .where(eq(sessions.id, sessionId));
  return true;
}

export function canAccessPermission(
  auth: AuthContext,
  permission: Permission
): boolean {
  if (auth.user.isSuperAdmin && auth.activeTenant) {
    return true;
  }
  if (!auth.activeMembership) return false;
  return hasPermission(
    auth.activeMembership.roleKey,
    permission,
    auth.activeMembership.customPermissions
  );
}
