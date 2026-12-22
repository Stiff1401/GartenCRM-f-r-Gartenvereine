"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import {
  tenantInvitations,
  tenantMemberships,
  tenantSettings,
  tenants,
  users,
  members,
} from "@/db/schema";
import { canAccessPermission, createSession, getCurrentAuth } from "@/lib/auth";
import {
  encryptSecret,
  generateOpaqueToken,
  hashPassword,
  hashToken,
} from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";
import type { ActionState } from "./auth";

const settingsSchema = z.object({
  shortName: z.string().trim().max(40).optional(),
  legalName: z.string().trim().min(2, "Offizieller Vereinsname ist erforderlich."),
  registryCourt: z.string().trim().optional(),
  registryNumber: z.string().trim().optional(),
  taxNumber: z.string().trim().optional(),
  exemptionNoticeDate: z.string().trim().optional(),
  exemptionNoticeAuthority: z.string().trim().optional(),
  exemptionNoticePurpose: z.string().trim().max(500).optional(),
  creditorId: z.string().trim().optional(),
  bankName: z.string().trim().optional(),
  iban: z.string().trim().optional(),
  bic: z.string().trim().optional(),
  skrStandard: z.enum(["SKR42", "SKR49"]),
  street: z.string().trim().optional(),
  postalCode: z.string().trim().optional(),
  city: z.string().trim().optional(),
  contactEmail: z.string().trim().email("Ungültige Kontakt-E-Mail.").or(z.literal("")),
  phone: z.string().trim().optional(),
  website: z.string().trim().optional(),
  logoUrl: z.string().trim().optional(),
  letterheadFooter: z.string().trim().optional(),
  smtpHost: z.string().trim().optional(),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional(),
  smtpUser: z.string().trim().optional(),
  smtpPassword: z.string().optional(),
  smtpFromEmail: z.string().trim().optional(),
  smtpFromName: z.string().trim().optional(),
});

export async function updateTenantSettingsAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) {
    return { error: "Keine aktive Vereinssitzung gefunden." };
  }
  if (!canAccessPermission(auth, "tenant.settings:write")) {
    return { error: "Keine Berechtigung zum Ändern der Vereinseinstellungen." };
  }

  const parsed = settingsSchema.safeParse({
    shortName: formData.get("shortName") ?? undefined,
    legalName: formData.get("legalName"),
    registryCourt: formData.get("registryCourt") ?? undefined,
    registryNumber: formData.get("registryNumber") ?? undefined,
    taxNumber: formData.get("taxNumber") ?? undefined,
    exemptionNoticeDate: formData.get("exemptionNoticeDate") ?? undefined,
    exemptionNoticeAuthority: formData.get("exemptionNoticeAuthority") ?? undefined,
    creditorId: formData.get("creditorId") ?? undefined,
    bankName: formData.get("bankName") ?? undefined,
    iban: formData.get("iban") ?? undefined,
    bic: formData.get("bic") ?? undefined,
    skrStandard: formData.get("skrStandard") ?? "SKR42",
    street: formData.get("street") ?? undefined,
    postalCode: formData.get("postalCode") ?? undefined,
    city: formData.get("city") ?? undefined,
    contactEmail: formData.get("contactEmail") ?? "",
    phone: formData.get("phone") ?? undefined,
    website: formData.get("website") ?? undefined,
    logoUrl: formData.get("logoUrl") ?? undefined,
    letterheadFooter: formData.get("letterheadFooter") ?? undefined,
    smtpHost: formData.get("smtpHost") ?? undefined,
    smtpPort: formData.get("smtpPort") || 587,
    smtpUser: formData.get("smtpUser") ?? undefined,
    smtpPassword: formData.get("smtpPassword") ?? undefined,
    smtpFromEmail: formData.get("smtpFromEmail") ?? undefined,
    smtpFromName: formData.get("smtpFromName") ?? undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben." };
  }

  const d = parsed.data;
  const tenantId = auth.activeTenant.id;

  const [currentSettings] = await db
    .select()
    .from(tenantSettings)
    .where(eq(tenantSettings.tenantId, tenantId))
    .limit(1);

  const encryptedSmtpPassword =
    d.smtpPassword && d.smtpPassword.trim().length > 0
      ? encryptSecret(d.smtpPassword.trim())
      : currentSettings?.smtpPasswordEncrypted ?? null;

  await db.transaction(async (tx) => {
    await tx
      .update(tenants)
      .set({
        shortName: d.shortName || auth.activeTenant!.shortName,
        updatedAt: new Date(),
      })
      .where(eq(tenants.id, tenantId));

    await tx
      .insert(tenantSettings)
      .values({
        tenantId,
        legalName: d.legalName,
        registryCourt: d.registryCourt || null,
        registryNumber: d.registryNumber || null,
        taxNumber: d.taxNumber || null,
        exemptionNoticeDate: d.exemptionNoticeDate || null,
        exemptionNoticeAuthority: d.exemptionNoticeAuthority || null,
        exemptionNoticePurpose: d.exemptionNoticePurpose || null,
        creditorId: d.creditorId || null,
        bankName: d.bankName || null,
        iban: d.iban || null,
        bic: d.bic || null,
        skrStandard: d.skrStandard,
        street: d.street || null,
        postalCode: d.postalCode || null,
        city: d.city || null,
        contactEmail: d.contactEmail || null,
        phone: d.phone || null,
        website: d.website || null,
        logoUrl: d.logoUrl || null,
        letterheadFooter: d.letterheadFooter || null,
        smtpHost: d.smtpHost || null,
        smtpPort: d.smtpPort ?? 587,
        smtpUser: d.smtpUser || null,
        smtpPasswordEncrypted: encryptedSmtpPassword,
        smtpFromEmail: d.smtpFromEmail || null,
        smtpFromName: d.smtpFromName || null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: tenantSettings.tenantId,
        set: {
          legalName: d.legalName,
          registryCourt: d.registryCourt || null,
          registryNumber: d.registryNumber || null,
          taxNumber: d.taxNumber || null,
          exemptionNoticeDate: d.exemptionNoticeDate || null,
          exemptionNoticeAuthority: d.exemptionNoticeAuthority || null,
          exemptionNoticePurpose: d.exemptionNoticePurpose || null,
          creditorId: d.creditorId || null,
          bankName: d.bankName || null,
          iban: d.iban || null,
          bic: d.bic || null,
          skrStandard: d.skrStandard,
          street: d.street || null,
          postalCode: d.postalCode || null,
          city: d.city || null,
          contactEmail: d.contactEmail || null,
          phone: d.phone || null,
          website: d.website || null,
          logoUrl: d.logoUrl || null,
          letterheadFooter: d.letterheadFooter || null,
          smtpHost: d.smtpHost || null,
          smtpPort: d.smtpPort ?? 587,
          smtpUser: d.smtpUser || null,
          smtpPasswordEncrypted: encryptedSmtpPassword,
          smtpFromEmail: d.smtpFromEmail || null,
          smtpFromName: d.smtpFromName || null,
          updatedAt: new Date(),
        },
      });
  });

  await recordAuditLog({
    tenantId,
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    action: "update",
    entityType: "tenant_settings",
    entityId: tenantId,
    summary: `Vereinseinstellungen & Branding aktualisiert (${d.skrStandard}).`,
    afterData: {
      legalName: d.legalName,
      skrStandard: d.skrStandard,
      ibanSet: Boolean(d.iban),
      smtpConfigured: Boolean(d.smtpHost),
    },
  });

  revalidatePath("/app/settings");
  revalidatePath("/app");
  return { success: "Vereinseinstellungen wurden gespeichert." };
}

const inviteSchema = z.object({
  email: z.string().trim().email("Bitte eine gültige E-Mail-Adresse eingeben."),
  roleKey: z.enum([
    "board_admin",
    "treasurer",
    "secretary",
    "utility_warden",
    "garden_advisor",
    "maintenance_warden",
    "member_portal",
  ]),
});

export interface InviteActionState extends ActionState {
  inviteUrl?: string;
}

export async function createInvitationAction(
  _prevState: InviteActionState,
  formData: FormData
): Promise<InviteActionState> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) {
    return { error: "Keine aktive Vereinssitzung." };
  }
  if (!canAccessPermission(auth, "tenant.users:manage")) {
    return { error: "Keine Berechtigung zur Benutzerverwaltung." };
  }

  const parsed = inviteSchema.safeParse({
    email: formData.get("email"),
    roleKey: formData.get("roleKey"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben." };
  }

  const email = parsed.data.email.toLowerCase();
  const tenantId = auth.activeTenant.id;

  if (parsed.data.roleKey === "member_portal") {
    const matches = await db.select({ id: members.id, userId: members.userId }).from(members).where(and(eq(members.tenantId, tenantId), sql`lower(${members.email}) = ${email}`)).limit(2);
    if (matches.length !== 1 || matches[0].userId) return { error: matches.length ? "Die Adresse muss genau einem noch nicht verknüpften Mitglied dieses Vereins gehören." : "Vor der Portal-Einladung muss das Mitglied mit dieser E-Mail-Adresse angelegt werden." };
  }

  const [existingUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existingUser) {
    const [existingMember] = await db
      .select({ id: tenantMemberships.id })
      .from(tenantMemberships)
      .where(
        and(
          eq(tenantMemberships.tenantId, tenantId),
          eq(tenantMemberships.userId, existingUser.id)
        )
      )
      .limit(1);

    if (existingMember) {
      return { error: "Diese Person gehört dem Verein bereits an." };
    }
  }

  const rawToken = generateOpaqueToken(24);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);

  await db.insert(tenantInvitations).values({
    tenantId,
    email,
    roleKey: parsed.data.roleKey,
    tokenHash: hashToken(rawToken),
    expiresAt,
    invitedByUserId: auth.user.id,
  });

  await recordAuditLog({
    tenantId,
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    action: "create",
    entityType: "tenant_invitation",
    summary: `Einladung an ${email} mit Rolle ${parsed.data.roleKey} erstellt.`,
  });

  revalidatePath("/app/team");
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return {
    success: `Einladung für ${email} erstellt.`,
    inviteUrl: `${baseUrl}/invite/${rawToken}`,
  };
}

export async function updateMembershipRoleAction(
  formData: FormData
): Promise<void> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) redirect("/login");
  if (!canAccessPermission(auth, "tenant.users:manage")) return;

  const membershipId = String(formData.get("membershipId") ?? "");
  const roleKey = String(formData.get("roleKey") ?? "");
  const validRole = z
    .enum([
      "board_admin",
      "treasurer",
      "secretary",
      "utility_warden",
      "garden_advisor",
      "maintenance_warden",
      "member_portal",
    ])
    .safeParse(roleKey);

  if (!membershipId || !validRole.success) return;

  const [target] = await db
    .select()
    .from(tenantMemberships)
    .where(
      and(
        eq(tenantMemberships.id, membershipId),
        eq(tenantMemberships.tenantId, auth.activeTenant.id)
      )
    )
    .limit(1);

  if (!target) return;

  await db
    .update(tenantMemberships)
    .set({ roleKey: validRole.data, updatedAt: new Date() })
    .where(eq(tenantMemberships.id, membershipId));

  await recordAuditLog({
    tenantId: auth.activeTenant.id,
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    action: "permission_change",
    entityType: "tenant_membership",
    entityId: membershipId,
    summary: `Rolle geändert von ${target.roleKey} auf ${validRole.data}.`,
    beforeData: { roleKey: target.roleKey },
    afterData: { roleKey: validRole.data },
  });

  revalidatePath("/app/team");
}

export async function toggleMembershipStatusAction(
  formData: FormData
): Promise<void> {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) redirect("/login");
  if (!canAccessPermission(auth, "tenant.users:manage")) return;

  const membershipId = String(formData.get("membershipId") ?? "");
  const [target] = await db
    .select()
    .from(tenantMemberships)
    .where(
      and(
        eq(tenantMemberships.id, membershipId),
        eq(tenantMemberships.tenantId, auth.activeTenant.id)
      )
    )
    .limit(1);

  if (!target || target.userId === auth.user.id) return;

  const nextStatus = target.status === "active" ? "disabled" : "active";
  await db
    .update(tenantMemberships)
    .set({ status: nextStatus, updatedAt: new Date() })
    .where(eq(tenantMemberships.id, membershipId));

  await recordAuditLog({
    tenantId: auth.activeTenant.id,
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    action: "status_change",
    entityType: "tenant_membership",
    entityId: membershipId,
    summary: `Mitglieds-Zugang auf "${nextStatus}" gesetzt.`,
  });

  revalidatePath("/app/team");
}

const acceptInviteSchema = z.object({
  token: z.string().min(10),
  fullName: z.string().trim().min(2, "Bitte Vor- und Nachnamen angeben.").optional(),
  password: z
    .string()
    .min(8, "Passwort muss mindestens 8 Zeichen haben.")
    .optional(),
});

export async function acceptInvitationAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = acceptInviteSchema.safeParse({
    token: formData.get("token"),
    fullName: formData.get("fullName") || undefined,
    password: formData.get("password") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben." };
  }

  const tokenHash = hashToken(parsed.data.token);
  const [invite] = await db
    .select()
    .from(tenantInvitations)
    .where(
      and(
        eq(tenantInvitations.tokenHash, tokenHash),
        isNull(tenantInvitations.acceptedAt)
      )
    )
    .limit(1);

  if (!invite || invite.expiresAt < new Date()) {
    return { error: "Diese Einladung ist ungültig oder bereits abgelaufen." };
  }

  let portalMemberId: string | null = null;
  if (invite.roleKey === "member_portal") {
    const matches = await db.select({ id: members.id, userId: members.userId }).from(members).where(and(eq(members.tenantId, invite.tenantId), sql`lower(${members.email}) = ${invite.email}`)).limit(2);
    if (matches.length !== 1 || matches[0].userId) return { error: "Die Vereinsverwaltung konnte kein eindeutig zugeordnetes, noch nicht verknüpftes Mitglied finden. Bitte den Vorstand kontaktieren." };
    portalMemberId = matches[0].id;
  }

  let [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, invite.email))
    .limit(1);

  if (!user) {
    if (!parsed.data.fullName || !parsed.data.password) {
      return { error: "Bitte Namen und Passwort für dein neues Konto festlegen." };
    }
    [user] = await db
      .insert(users)
      .values({
        email: invite.email,
        fullName: parsed.data.fullName,
        passwordHash: hashPassword(parsed.data.password),
        isActive: true,
      })
      .returning();
  }

  try {
    await db.transaction(async (tx) => {
    await tx
      .insert(tenantMemberships)
      .values({
        tenantId: invite.tenantId,
        userId: user.id,
        roleKey: invite.roleKey,
        status: "active",
        invitedByUserId: invite.invitedByUserId,
      })
      .onConflictDoUpdate({
        target: [tenantMemberships.tenantId, tenantMemberships.userId],
        set: {
          roleKey: invite.roleKey,
          status: "active",
          updatedAt: new Date(),
        },
      });

    if (portalMemberId) {
      const [linked] = await tx.update(members).set({ userId: user.id, updatedAt: new Date() }).where(and(eq(members.id, portalMemberId), eq(members.tenantId, invite.tenantId), isNull(members.userId))).returning({ id: members.id });
      if (!linked) throw new Error("Mitglied wurde bereits mit einem anderen Konto verknüpft.");
    }

    await tx
      .update(tenantInvitations)
      .set({ acceptedAt: new Date() })
      .where(eq(tenantInvitations.id, invite.id));
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Einladung konnte nicht verknüpft werden." };
  }

  await recordAuditLog({
    tenantId: invite.tenantId,
    actorUserId: user.id,
    actorEmail: user.email,
    action: "create",
    entityType: "tenant_membership",
    summary: `${user.email} hat Einladung als ${invite.roleKey} angenommen.`,
  });

  await createSession(user.id, invite.tenantId);
  redirect("/app");
}
