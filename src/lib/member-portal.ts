import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { canAccessPermission, type AuthContext } from "@/lib/auth";

export async function getCurrentPortalMember(auth: AuthContext) {
  if (!auth.activeTenant || !canAccessPermission(auth, "portal:self_service")) return null;
  const [member] = await db.select().from(members).where(and(eq(members.tenantId, auth.activeTenant.id), eq(members.userId, auth.user.id))).limit(1);
  return member ?? null;
}
