"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import {
  auditLogs,
  tenantMemberships,
  tenantSettings,
  tenants,
  users,
} from "@/db/schema";
import {
  createSession,
  destroySession,
  getCurrentAuth,
  switchSessionTenant,
} from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";

export interface ActionState {
  error?: string;
  success?: string;
}

const loginSchema = z.object({
  email: z.string().trim().email("Bitte eine gültige E-Mail-Adresse eingeben."),
  password: z.string().min(1, "Bitte ein Passwort eingeben."),
});

export async function loginAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingabe." };
  }

  const email = parsed.data.email.toLowerCase();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!user || !user.isActive || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return { error: "E-Mail oder Passwort ist nicht korrekt." };
  }

  const memberships = await db
    .select({ tenantId: tenantMemberships.tenantId })
    .from(tenantMemberships)
    .where(eq(tenantMemberships.userId, user.id))
    .limit(1);

  const firstTenantId = memberships[0]?.tenantId ?? null;

  await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, user.id));

  await createSession(user.id, firstTenantId);
  await recordAuditLog({
    tenantId: firstTenantId,
    actorUserId: user.id,
    actorEmail: user.email,
    action: "login",
    entityType: "user",
    entityId: user.id,
    summary: `Anmeldung von ${user.email}`,
  });

  if (user.isSuperAdmin && !firstTenantId) {
    redirect("/admin");
  }
  redirect("/app");
}

function slugifyVerein(name: string): string {
  return name
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

const registerTrialSchema = z.object({
  clubName: z.string().trim().min(3, "Vereinsname muss mindestens 3 Zeichen haben."),
  city: z.string().trim().min(2, "Bitte Ort angeben."),
  skrStandard: z.enum(["SKR42", "SKR49"]),
  estimatedPlots: z.coerce.number().int().min(5).max(5000).default(50),
  fullName: z.string().trim().min(2, "Bitte Vor- und Nachnamen angeben."),
  email: z.string().trim().email("Bitte gültige E-Mail-Adresse eingeben."),
  password: z.string().min(8, "Passwort muss mindestens 8 Zeichen lang sein."),
});

export async function registerTrialTenantAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = registerTrialSchema.safeParse({
    clubName: formData.get("clubName"),
    city: formData.get("city"),
    skrStandard: formData.get("skrStandard") ?? "SKR42",
    estimatedPlots: formData.get("estimatedPlots") ?? 50,
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben." };
  }

  const email = parsed.data.email.toLowerCase();
  const [existingUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existingUser) {
    return {
      error:
        "Zu dieser E-Mail-Adresse existiert bereits ein Konto. Bitte melde dich an.",
    };
  }

  const baseSlug = slugifyVerein(parsed.data.clubName) || "gartenverein";
  let slug = baseSlug;
  const [slugCollision] = await db
    .select({ id: tenants.id })
    .from(tenants)
    .where(eq(tenants.slug, slug))
    .limit(1);
  if (slugCollision) {
    slug = `${baseSlug}-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  const trialEndsAt = new Date();
  trialEndsAt.setDate(trialEndsAt.getDate() + 30);

  const created = await db.transaction(async (tx) => {
    const [newUser] = await tx
      .insert(users)
      .values({
        email,
        fullName: parsed.data.fullName,
        passwordHash: hashPassword(parsed.data.password),
        isSuperAdmin: false,
        isActive: true,
      })
      .returning();

    const [newTenant] = await tx
      .insert(tenants)
      .values({
        slug,
        name: parsed.data.clubName,
        shortName: parsed.data.clubName.slice(0, 28),
        status: "trial",
        planTier: "trial",
        maxPlots: Math.max(50, parsed.data.estimatedPlots),
        monthlyPriceCents: 0,
        trialEndsAt,
        billingEmail: email,
        billingNotes: `Self-Service Testphase (${parsed.data.estimatedPlots} geschätzte Parzellen).`,
      })
      .returning();

    await tx.insert(tenantSettings).values({
      tenantId: newTenant.id,
      legalName: parsed.data.clubName,
      city: parsed.data.city,
      contactEmail: email,
      skrStandard: parsed.data.skrStandard,
    });

    await tx.insert(tenantMemberships).values({
      tenantId: newTenant.id,
      userId: newUser.id,
      roleKey: "board_admin",
      status: "active",
    });

    await tx.insert(auditLogs).values({
      tenantId: newTenant.id,
      actorUserId: newUser.id,
      actorEmail: newUser.email,
      action: "create",
      entityType: "tenant",
      entityId: newTenant.id,
      summary: `Neuer Testverein "${newTenant.name}" über Self-Service registriert.`,
      afterData: {
        slug: newTenant.slug,
        skrStandard: parsed.data.skrStandard,
        trialEndsAt: trialEndsAt.toISOString(),
      },
    });

    return { user: newUser, tenant: newTenant };
  });

  await createSession(created.user.id, created.tenant.id);
  redirect("/app");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}

export async function switchTenantAction(formData: FormData): Promise<void> {
  const auth = await getCurrentAuth();
  if (!auth) redirect("/login");

  const tenantId = String(formData.get("tenantId") ?? "");
  if (!tenantId) return;

  const switched = await switchSessionTenant(
    auth.sessionId,
    auth.user.id,
    auth.user.isSuperAdmin,
    tenantId
  );

  if (switched) {
    revalidatePath("/app");
  }
  redirect("/app");
}
