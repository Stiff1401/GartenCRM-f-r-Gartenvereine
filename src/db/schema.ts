import {
  pgTable,
  pgEnum,
  uuid,
  text,
  boolean,
  integer,
  serial,
  numeric,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const tenantStatusEnum = pgEnum("tenant_status", [
  "trial",
  "active",
  "suspended",
  "cancelled",
]);

export const planTierEnum = pgEnum("plan_tier", [
  "trial",
  "small",
  "medium",
  "large",
  "enterprise",
]);

export const roleKeyEnum = pgEnum("role_key", [
  "board_admin",
  "treasurer",
  "secretary",
  "utility_warden",
  "garden_advisor",
  "maintenance_warden",
  "member_portal",
]);

export const membershipStatusEnum = pgEnum("membership_status", [
  "active",
  "invited",
  "disabled",
]);

export const skrStandardEnum = pgEnum("skr_standard", ["SKR42", "SKR49"]);

export const auditActionEnum = pgEnum("audit_action", [
  "create",
  "update",
  "delete",
  "login",
  "status_change",
  "permission_change",
  "export",
]);

export const platformInvoiceStatusEnum = pgEnum("platform_invoice_status", [
  "draft",
  "sent",
  "paid",
  "overdue",
  "cancelled",
]);

// Phase 2 Enums
export const plotStatusEnum = pgEnum("plot_status", [
  "leased",
  "terminated",
  "vacant",
  "in_valuation",
  "inactive",
]);

export const memberTypeEnum = pgEnum("member_type", [
  "active_tenant",
  "co_tenant",
  "passive",
  "honorary",
  "former",
  "applicant",
]);

export const dispatchChannelEnum = pgEnum("dispatch_channel", ["email", "post"]);

export const waitlistStatusEnum = pgEnum("waitlist_status", [
  "waiting",
  "invited",
  "accepted",
  "declined",
  "expired",
]);

export const leaseTypeEnum = pgEnum("lease_type", ["sublease", "special"]);

export const leaseStatusEnum = pgEnum("lease_status", [
  "active",
  "terminated",
  "ended",
]);

export const leasePartyRoleEnum = pgEnum("lease_party_role", [
  "primary_tenant",
  "co_tenant",
  "billing_recipient",
]);

export const depositStatusEnum = pgEnum("deposit_status", [
  "pending",
  "paid",
  "partially_refunded",
  "refunded",
]);

export const meterTypeEnum = pgEnum("meter_type", ["water", "electricity", "wastewater", "other"]);
export const meterScopeEnum = pgEnum("meter_scope", ["facility_main", "common", "plot"]);
export const meterStatusEnum = pgEnum("meter_status", ["active", "replaced", "inactive"]);
export const meterReadingTypeEnum = pgEnum("meter_reading_type", ["annual", "interim", "replacement_out", "replacement_in", "estimated"]);
export const workEventStatusEnum = pgEnum("work_event_status", ["planned", "completed", "cancelled"]);
export const workLogStatusEnum = pgEnum("work_log_status", ["pending", "approved", "rejected"]);
export const inspectionReasonEnum = pgEnum("inspection_reason", ["regular", "tenant_change", "complaint", "other"]);
export const defectStatusEnum = pgEnum("defect_status", ["open", "reminded", "warning_sent", "resolved", "deducted_in_valuation"]);
export const billingRunStatusEnum = pgEnum("billing_run_status", ["draft", "issued", "cancelled"]);
export const billingLineTypeEnum = pgEnum("billing_line_type", ["work_duty"]);
export const taxSphereEnum = pgEnum("tax_sphere", ["ideell", "vermoegensverwaltung", "zweckbetrieb", "wirtschaftlicher_geschaeftsbetrieb"]);
export const accountKindEnum = pgEnum("account_kind", ["income", "expense"]);
export const financialAccountTypeEnum = pgEnum("financial_account_type", ["bank", "cash", "savings", "deposit"]);
export const ledgerDirectionEnum = pgEnum("ledger_direction", ["income", "expense"]);
export const invoiceStatusEnum = pgEnum("invoice_status", ["draft", "issued", "partially_paid", "paid", "cancelled"]);
export const dunningStatusEnum = pgEnum("dunning_status", ["draft", "sent", "cancelled"]);
export const donationReceiptStatusEnum = pgEnum("donation_receipt_status", ["draft", "issued", "void"]);
export const donationTypeEnum = pgEnum("donation_type", ["money", "in_kind", "expense_waiver"]);
export const mandateStatusEnum = pgEnum("mandate_status", ["active", "revoked", "expired"]);
export const bankImportStatusEnum = pgEnum("bank_import_status", ["imported", "reviewed"]);
export const documentVisibilityEnum = pgEnum("document_visibility", ["board", "shared"]);
export const calendarEventTypeEnum = pgEnum("calendar_event_type", ["meeting", "assembly", "work", "reading", "fest", "other"]);
export const dispatchStatusEnum = pgEnum("dispatch_status", ["queued", "sent", "failed", "printed"]);

export interface PlotMapGeometry {
  x: number;
  y: number;
  w: number;
  h: number;
  points?: Array<{ x: number; y: number }>;
}

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    fullName: text("full_name").notNull(),
    isSuperAdmin: boolean("is_super_admin").default(false).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("users_email_idx").on(table.email)]
);

export const tenants = pgTable(
  "tenants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    shortName: text("short_name"),
    status: tenantStatusEnum("status").default("trial").notNull(),
    planTier: planTierEnum("plan_tier").default("trial").notNull(),
    maxPlots: integer("max_plots").default(50).notNull(),
    monthlyPriceCents: integer("monthly_price_cents").default(0).notNull(),
    trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
    activatedAt: timestamp("activated_at", { withTimezone: true }),
    activatedByUserId: uuid("activated_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    billingEmail: text("billing_email"),
    billingNotes: text("billing_notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("tenants_slug_idx").on(table.slug),
    index("tenants_status_idx").on(table.status),
  ]
);

export const tenantSettings = pgTable("tenant_settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  legalName: text("legal_name"),
  registryCourt: text("registry_court"),
  registryNumber: text("registry_number"),
  taxNumber: text("tax_number"),
  exemptionNoticeDate: text("exemption_notice_date"),
  exemptionNoticeAuthority: text("exemption_notice_authority"),
  exemptionNoticePurpose: text("exemption_notice_purpose"),
  creditorId: text("creditor_id"),
  bankName: text("bank_name"),
  iban: text("iban"),
  bic: text("bic"),
  skrStandard: skrStandardEnum("skr_standard").default("SKR42").notNull(),
  street: text("street"),
  postalCode: text("postal_code"),
  city: text("city"),
  contactEmail: text("contact_email"),
  phone: text("phone"),
  website: text("website"),
  logoUrl: text("logo_url"),
  letterheadFooter: text("letterhead_footer"),
  smtpHost: text("smtp_host"),
  smtpPort: integer("smtp_port").default(587),
  smtpUser: text("smtp_user"),
  smtpPasswordEncrypted: text("smtp_password_encrypted"),
  smtpFromEmail: text("smtp_from_email"),
  smtpFromName: text("smtp_from_name"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const tenantMemberships = pgTable(
  "tenant_memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleKey: roleKeyEnum("role_key").notNull(),
    customPermissions: jsonb("custom_permissions").$type<string[] | null>(),
    status: membershipStatusEnum("status").default("active").notNull(),
    invitedByUserId: uuid("invited_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("tenant_memberships_tenant_user_idx").on(
      table.tenantId,
      table.userId
    ),
    index("tenant_memberships_user_idx").on(table.userId),
  ]
);

export const tenantInvitations = pgTable(
  "tenant_invitations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    roleKey: roleKeyEnum("role_key").notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    invitedByUserId: uuid("invited_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("tenant_invitations_token_idx").on(table.tokenHash),
    index("tenant_invitations_tenant_idx").on(table.tenantId),
  ]
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    activeTenantId: uuid("active_tenant_id").references(() => tenants.id, {
      onDelete: "set null",
    }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_idx").on(table.tokenHash),
    index("sessions_user_idx").on(table.userId),
  ]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").references(() => tenants.id, {
      onDelete: "set null",
    }),
    actorUserId: uuid("actor_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    actorEmail: text("actor_email"),
    action: auditActionEnum("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    summary: text("summary").notNull(),
    beforeData: jsonb("before_data").$type<Record<string, unknown> | null>(),
    afterData: jsonb("after_data").$type<Record<string, unknown> | null>(),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("audit_logs_tenant_created_idx").on(table.tenantId, table.createdAt),
    index("audit_logs_entity_idx").on(table.entityType, table.entityId),
  ]
);

export const platformBillingRecords = pgTable(
  "platform_billing_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    invoiceNumber: text("invoice_number").notNull(),
    periodStart: text("period_start").notNull(),
    periodEnd: text("period_end").notNull(),
    amountCents: integer("amount_cents").notNull(),
    status: platformInvoiceStatusEnum("status").default("draft").notNull(),
    notes: text("notes"),
    issuedAt: timestamp("issued_at", { withTimezone: true }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("platform_billing_invoice_number_idx").on(table.invoiceNumber),
    index("platform_billing_tenant_idx").on(table.tenantId),
  ]
);

export const documents = pgTable("documents", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  title: text("title").notNull(), category: text("category").notNull(), fileName: text("file_name").notNull(),
  contentType: text("content_type").notNull(), fileSize: integer("file_size").notNull(), objectKey: text("object_key").notNull(),
  hashSha256: text("hash_sha256").notNull(), visibility: documentVisibilityEnum("visibility").default("board").notNull(),
  memberId: uuid("member_id").references(() => members.id, { onDelete: "set null" }),
  plotId: uuid("plot_id").references(() => plots.id, { onDelete: "set null" }),
  facilityId: uuid("facility_id").references(() => facilities.id, { onDelete: "set null" }),
  uploadedByUserId: uuid("uploaded_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("documents_tenant_created_idx").on(table.tenantId, table.createdAt), index("documents_tenant_member_idx").on(table.tenantId, table.memberId)]);

export const documentTemplates = pgTable("document_templates", {
  id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  name: text("name").notNull(), kind: text("kind").default("general").notNull(), subject: text("subject"), bodyHtml: text("body_html").notNull(),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(), updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("document_templates_tenant_name_idx").on(table.tenantId, table.name)]);

export const calendarEvents = pgTable("calendar_events", {
  id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  title: text("title").notNull(), description: text("description"), eventType: calendarEventTypeEnum("event_type").default("other").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(), endsAt: timestamp("ends_at", { withTimezone: true }), location: text("location"),
  facilityId: uuid("facility_id").references(() => facilities.id, { onDelete: "set null" }), attendeeMemberIds: jsonb("attendee_member_ids").$type<string[]>().default([]).notNull(),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }), createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("calendar_events_tenant_start_idx").on(table.tenantId, table.startsAt)]);

export const communicationBatches = pgTable("communication_batches", {
  id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  title: text("title").notNull(), channel: text("channel").notNull(), templateId: uuid("template_id").references(() => documentTemplates.id, { onDelete: "set null" }),
  subject: text("subject"), bodyHtml: text("body_html").notNull(), sortBy: text("sort_by").default("plot").notNull(), attachmentDocumentIds: jsonb("attachment_document_ids").$type<string[]>().default([]).notNull(),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }), createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("communication_batches_tenant_created_idx").on(table.tenantId, table.createdAt)]);

export const dispatchItems = pgTable("dispatch_items", {
  id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  batchId: uuid("batch_id").notNull().references(() => communicationBatches.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").references(() => members.id, { onDelete: "set null" }), recipientName: text("recipient_name").notNull(), recipientEmail: text("recipient_email"), recipientStreet: text("recipient_street"), recipientPostalCode: text("recipient_postal_code"), recipientCity: text("recipient_city"),
  renderedHtml: text("rendered_html").notNull(), status: dispatchStatusEnum("status").default("queued").notNull(), error: text("error"),
  sentAt: timestamp("sent_at", { withTimezone: true }), createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("dispatch_items_tenant_batch_idx").on(table.tenantId, table.batchId), index("dispatch_items_batch_status_idx").on(table.batchId, table.status)]);

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  memberships: many(tenantMemberships),
  sessions: many(sessions),
}));

export const tenantsRelations = relations(tenants, ({ one, many }) => ({
  settings: one(tenantSettings, {
    fields: [tenants.id],
    references: [tenantSettings.tenantId],
  }),
  memberships: many(tenantMemberships),
  invitations: many(tenantInvitations),
  auditLogs: many(auditLogs),
  billingRecords: many(platformBillingRecords),
}));

export const tenantSettingsRelations = relations(tenantSettings, ({ one }) => ({
  tenant: one(tenants, {
    fields: [tenantSettings.tenantId],
    references: [tenants.id],
  }),
}));

export const tenantMembershipsRelations = relations(
  tenantMemberships,
  ({ one }) => ({
    tenant: one(tenants, {
      fields: [tenantMemberships.tenantId],
      references: [tenants.id],
    }),
    user: one(users, {
      fields: [tenantMemberships.userId],
      references: [users.id],
    }),
  })
);

// ============================================================================
// Phase 2: Anlagen, Zonen, Parzellen, Mitglieder, Verträge, Kaution, Warteliste
// ============================================================================

export const facilities = pgTable(
  "facilities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    address: text("address"),
    description: text("description"),
    mapImageUrl: text("map_image_url"),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("facilities_tenant_name_idx").on(table.tenantId, table.name),
    index("facilities_tenant_idx").on(table.tenantId),
  ]
);

export const pricingZones = pgTable(
  "pricing_zones",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    facilityId: uuid("facility_id")
      .notNull()
      .references(() => facilities.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    rentPerSqmEur: numeric("rent_per_sqm_eur", {
      precision: 10,
      scale: 4,
    }).notNull(),
    validFrom: text("valid_from").notNull(),
    validTo: text("valid_to"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("pricing_zones_tenant_facility_idx").on(
      table.tenantId,
      table.facilityId
    ),
  ]
);

export const plots = pgTable(
  "plots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    facilityId: uuid("facility_id")
      .notNull()
      .references(() => facilities.id, { onDelete: "cascade" }),
    pricingZoneId: uuid("pricing_zone_id").references(() => pricingZones.id, {
      onDelete: "set null",
    }),
    plotNumber: text("plot_number").notNull(),
    areaSqm: numeric("area_sqm", { precision: 10, scale: 2 }).notNull(),
    extraAreaSqm: numeric("extra_area_sqm", { precision: 10, scale: 2 })
      .default("0.00")
      .notNull(),
    status: plotStatusEnum("status").default("vacant").notNull(),
    hasElectricity: boolean("has_electricity").default(true).notNull(),
    hasSeasonalWater: boolean("has_seasonal_water").default(true).notNull(),
    hasYearRoundWater: boolean("has_year_round_water").default(false).notNull(),
    hasSepticTank: boolean("has_septic_tank").default(false).notNull(),
    cabinAreaSqm: numeric("cabin_area_sqm", { precision: 8, scale: 2 }),
    cabinBuildYear: integer("cabin_build_year"),
    cabinProtected: boolean("cabin_protected").default(false).notNull(),
    mapGeometry: jsonb("map_geometry").$type<PlotMapGeometry | null>(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("plots_tenant_facility_number_idx").on(
      table.tenantId,
      table.facilityId,
      table.plotNumber
    ),
    index("plots_tenant_status_idx").on(table.tenantId, table.status),
  ]
);

export const members = pgTable(
  "members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    memberNumber: text("member_number"),
    memberType: memberTypeEnum("member_type")
      .default("active_tenant")
      .notNull(),
    salutation: text("salutation"),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    street: text("street"),
    postalCode: text("postal_code"),
    city: text("city"),
    email: text("email"),
    phone: text("phone"),
    birthDate: text("birth_date"),
    joinedAt: text("joined_at"),
    leftAt: text("left_at"),
    preferredDispatch: dispatchChannelEnum("preferred_dispatch")
      .default("email")
      .notNull(),
    notes: text("notes"),
    anonymizedAt: timestamp("anonymized_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("members_tenant_name_idx").on(
      table.tenantId,
      table.lastName,
      table.firstName
    ),
    index("members_tenant_type_idx").on(table.tenantId, table.memberType),
  ]
);

export const leases = pgTable(
  "leases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    plotId: uuid("plot_id")
      .notNull()
      .references(() => plots.id, { onDelete: "cascade" }),
    contractNumber: text("contract_number").notNull(),
    leaseType: leaseTypeEnum("lease_type").default("sublease").notNull(),
    status: leaseStatusEnum("status").default("active").notNull(),
    startDate: text("start_date").notNull(),
    terminationReceivedAt: text("termination_received_at"),
    endDate: text("end_date"),
    admissionFeeCents: integer("admission_fee_cents").default(0).notNull(),
    valuationFeeCents: integer("valuation_fee_cents").default(0).notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("leases_tenant_contract_idx").on(
      table.tenantId,
      table.contractNumber
    ),
    index("leases_tenant_plot_idx").on(table.tenantId, table.plotId),
    index("leases_tenant_status_idx").on(table.tenantId, table.status),
  ]
);

export const leaseParties = pgTable(
  "lease_parties",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    leaseId: uuid("lease_id")
      .notNull()
      .references(() => leases.id, { onDelete: "cascade" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    role: leasePartyRoleEnum("role").default("primary_tenant").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("lease_parties_unique_idx").on(
      table.leaseId,
      table.memberId,
      table.role
    ),
    index("lease_parties_member_idx").on(table.tenantId, table.memberId),
  ]
);

export const securityDeposits = pgTable(
  "security_deposits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    leaseId: uuid("lease_id")
      .notNull()
      .references(() => leases.id, { onDelete: "cascade" }),
    requiredAmountCents: integer("required_amount_cents").notNull(),
    paidAmountCents: integer("paid_amount_cents").default(0).notNull(),
    paidAt: text("paid_at"),
    custodyAccount: text("custody_account"),
    refundedAmountCents: integer("refunded_amount_cents").default(0).notNull(),
    refundedAt: text("refunded_at"),
    deductionNotes: text("deduction_notes"),
    status: depositStatusEnum("status").default("pending").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("security_deposits_lease_idx").on(table.leaseId),
    index("security_deposits_tenant_idx").on(table.tenantId),
  ]
);

export const waitlistEntries = pgTable(
  "waitlist_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    preferredFacilityId: uuid("preferred_facility_id").references(
      () => facilities.id,
      { onDelete: "set null" }
    ),
    appliedAt: text("applied_at").notNull(),
    priorityScore: integer("priority_score").default(0).notNull(),
    minAreaSqm: integer("min_area_sqm"),
    maxAreaSqm: integer("max_area_sqm"),
    maxBudgetCents: integer("max_budget_cents"),
    status: waitlistStatusEnum("status").default("waiting").notNull(),
    assignedPlotId: uuid("assigned_plot_id").references(() => plots.id, {
      onDelete: "set null",
    }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("waitlist_tenant_status_idx").on(table.tenantId, table.status),
  ]
);

export const meters = pgTable("meters", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  facilityId: uuid("facility_id").notNull().references(() => facilities.id, { onDelete: "cascade" }),
  plotId: uuid("plot_id").references(() => plots.id, { onDelete: "set null" }),
  meterNumber: text("meter_number").notNull(),
  type: meterTypeEnum("type").notNull(),
  scope: meterScopeEnum("scope").notNull(),
  unit: text("unit").notNull(),
  multiplier: numeric("multiplier", { precision: 10, scale: 4 }).default("1.0000").notNull(),
  installedAt: text("installed_at").notNull(),
  removedAt: text("removed_at"),
  calibrationDueAt: text("calibration_due_at"),
  replacedMeterId: uuid("replaced_meter_id"),
  status: meterStatusEnum("status").default("active").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("meters_tenant_number_idx").on(table.tenantId, table.meterNumber),
  index("meters_tenant_facility_idx").on(table.tenantId, table.facilityId),
  index("meters_tenant_plot_idx").on(table.tenantId, table.plotId),
]);

export const meterReadings = pgTable("meter_readings", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  meterId: uuid("meter_id").notNull().references(() => meters.id, { onDelete: "cascade" }),
  clientRequestId: text("client_request_id"),
  readingDate: text("reading_date").notNull(),
  value: numeric("value", { precision: 14, scale: 4 }).notNull(),
  readingType: meterReadingTypeEnum("reading_type").default("annual").notNull(),
  photoUrl: text("photo_url"),
  note: text("note"),
  recordedByUserId: uuid("recorded_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("meter_readings_tenant_client_request_idx").on(table.tenantId, table.clientRequestId), index("meter_readings_tenant_meter_date_idx").on(table.tenantId, table.meterId, table.readingDate)]);

export const workEvents = pgTable("work_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  facilityId: uuid("facility_id").references(() => facilities.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  description: text("description"),
  eventDate: text("event_date").notNull(),
  durationHours: numeric("duration_hours", { precision: 5, scale: 2 }).notNull(),
  maxHelpers: integer("max_helpers"),
  status: workEventStatusEnum("status").default("planned").notNull(),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("work_events_tenant_date_idx").on(table.tenantId, table.eventDate)]);

export const workLogs = pgTable("work_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
  eventId: uuid("event_id").references(() => workEvents.id, { onDelete: "set null" }),
  workDate: text("work_date").notNull(),
  hours: numeric("hours", { precision: 5, scale: 2 }).notNull(),
  description: text("description"),
  status: workLogStatusEnum("status").default("approved").notNull(),
  confirmedByUserId: uuid("confirmed_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("work_logs_tenant_member_date_idx").on(table.tenantId, table.memberId, table.workDate)]);

export const workExemptions = pgTable("work_exemptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  reductionPercent: integer("reduction_percent").default(100).notNull(),
  validFrom: text("valid_from").notNull(),
  validTo: text("valid_to"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("work_exemptions_tenant_member_idx").on(table.tenantId, table.memberId)]);

export const inspections = pgTable("inspections", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  facilityId: uuid("facility_id").notNull().references(() => facilities.id, { onDelete: "cascade" }),
  inspectionDate: text("inspection_date").notNull(),
  reason: inspectionReasonEnum("reason").default("regular").notNull(),
  inspectorUserId: uuid("inspector_user_id").references(() => users.id, { onDelete: "set null" }),
  summary: text("summary"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("inspections_tenant_date_idx").on(table.tenantId, table.inspectionDate)]);

export const defects = pgTable("defects", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  inspectionId: uuid("inspection_id").notNull().references(() => inspections.id, { onDelete: "cascade" }),
  plotId: uuid("plot_id").notNull().references(() => plots.id, { onDelete: "cascade" }),
  category: text("category").notNull(),
  severity: integer("severity").default(2).notNull(),
  description: text("description").notNull(),
  photoUrl: text("photo_url"),
  dueDate: text("due_date"),
  followUpDate: text("follow_up_date"),
  status: defectStatusEnum("status").default("open").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("defects_tenant_status_idx").on(table.tenantId, table.status)]);

export const workDutyPolicies = pgTable("work_duty_policies", {
  tenantId: uuid("tenant_id").primaryKey().references(() => tenants.id, { onDelete: "cascade" }),
  basis: text("basis").default("per_plot").notNull(),
  annualHoursPerPlot: numeric("annual_hours_per_plot", { precision: 6, scale: 2 }).default("10.00").notNull(),
  annualHoursPerMember: numeric("annual_hours_per_member", { precision: 6, scale: 2 }).default("0.00").notNull(),
  compensationCentsPerHour: integer("compensation_cents_per_hour").default(2000).notNull(),
  exemptionAge: integer("exemption_age").default(70).notNull(),
  carryoverEnabled: boolean("carryover_enabled").default(false).notNull(),
  carryoverLimitHours: numeric("carryover_limit_hours", { precision: 6, scale: 2 }).default("0.00").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const billingRuns = pgTable("billing_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  billingYear: integer("billing_year").notNull(),
  status: billingRunStatusEnum("status").default("draft").notNull(),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("billing_runs_tenant_year_idx").on(table.tenantId, table.billingYear), index("billing_runs_tenant_created_idx").on(table.tenantId, table.createdAt)]);

export const billingRunLines = pgTable("billing_run_lines", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  billingRunId: uuid("billing_run_id").notNull().references(() => billingRuns.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").notNull().references(() => members.id, { onDelete: "restrict" }),
  lineType: billingLineTypeEnum("line_type").notNull(),
  billingYear: integer("billing_year").notNull(),
  description: text("description").notNull(),
  unpaidHours: numeric("unpaid_hours", { precision: 7, scale: 2 }).notNull(),
  unitAmountCents: integer("unit_amount_cents").notNull(),
  amountCents: integer("amount_cents").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("billing_run_lines_unique_member_type_idx").on(table.billingRunId, table.memberId, table.lineType), index("billing_run_lines_tenant_member_idx").on(table.tenantId, table.memberId)]);

export const financialAccounts = pgTable("financial_accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  accountingCode: text("accounting_code"),
  accountType: financialAccountTypeEnum("account_type").notNull(),
  openingBalanceCents: integer("opening_balance_cents").default(0).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("financial_accounts_tenant_name_idx").on(table.tenantId, table.name), index("financial_accounts_tenant_idx").on(table.tenantId)]);

export const accounts = pgTable("accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  accountNumber: text("account_number").notNull(),
  name: text("name").notNull(),
  standard: skrStandardEnum("standard").notNull(),
  kind: accountKindEnum("kind").notNull(),
  sphere: taxSphereEnum("sphere").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("accounts_tenant_number_idx").on(table.tenantId, table.accountNumber), index("accounts_tenant_sphere_idx").on(table.tenantId, table.sphere)]);

export const ledgerTransactions = pgTable("ledger_transactions", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  financialAccountId: uuid("financial_account_id").notNull().references(() => financialAccounts.id, { onDelete: "restrict" }),
  transactionDate: text("transaction_date").notNull(),
  valueDate: text("value_date"),
  description: text("description").notNull(),
  receiptReference: text("receipt_reference"),
  receiptObjectKey: text("receipt_object_key"),
  receiptHashSha256: text("receipt_hash_sha256"),
  totalAmountCents: integer("total_amount_cents").notNull(),
  isLocked: boolean("is_locked").default(false).notNull(),
  lockedAt: timestamp("locked_at", { withTimezone: true }),
  hashSha256: text("hash_sha256"),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("ledger_transactions_tenant_date_idx").on(table.tenantId, table.transactionDate), index("ledger_transactions_tenant_locked_idx").on(table.tenantId, table.isLocked)]);

export const ledgerLines = pgTable("ledger_lines", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  transactionId: uuid("transaction_id").notNull().references(() => ledgerTransactions.id, { onDelete: "cascade" }),
  accountId: uuid("account_id").notNull().references(() => accounts.id, { onDelete: "restrict" }),
  direction: ledgerDirectionEnum("direction").notNull(),
  amountCents: integer("amount_cents").notNull(),
  note: text("note"),
}, (table) => [index("ledger_lines_tenant_transaction_idx").on(table.tenantId, table.transactionId), index("ledger_lines_tenant_account_idx").on(table.tenantId, table.accountId)]);

export const invoices = pgTable("invoices", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  billingRunId: uuid("billing_run_id").notNull().references(() => billingRuns.id, { onDelete: "restrict" }),
  memberId: uuid("member_id").notNull().references(() => members.id, { onDelete: "restrict" }),
  invoiceNumber: text("invoice_number").notNull(),
  issueDate: text("issue_date").notNull(),
  dueDate: text("due_date"),
  status: invoiceStatusEnum("status").default("draft").notNull(),
  totalAmountCents: integer("total_amount_cents").notNull(),
  issuedAt: timestamp("issued_at", { withTimezone: true }),
  lockedAt: timestamp("locked_at", { withTimezone: true }),
  hashSha256: text("hash_sha256"),
  originalPdfObjectKey: text("original_pdf_object_key"),
  sepaExportedAt: timestamp("sepa_exported_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("invoices_tenant_number_idx").on(table.tenantId, table.invoiceNumber), uniqueIndex("invoices_run_member_idx").on(table.billingRunId, table.memberId), index("invoices_tenant_member_idx").on(table.tenantId, table.memberId)]);

export const invoiceLines = pgTable("invoice_lines", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  invoiceId: uuid("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  amountCents: integer("amount_cents").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("invoice_lines_tenant_invoice_idx").on(table.tenantId, table.invoiceId)]);

export const creditNotes = pgTable("credit_notes", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  invoiceId: uuid("invoice_id").notNull().references(() => invoices.id, { onDelete: "restrict" }),
  creditNoteNumber: text("credit_note_number").notNull(),
  issueDate: text("issue_date").notNull(),
  reason: text("reason").notNull(),
  amountCents: integer("amount_cents").notNull(),
  pdfObjectKey: text("pdf_object_key").notNull(),
  hashSha256: text("hash_sha256").notNull(),
  issuedAt: timestamp("issued_at", { withTimezone: true }).defaultNow().notNull(),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("credit_notes_tenant_number_idx").on(table.tenantId, table.creditNoteNumber), index("credit_notes_tenant_invoice_idx").on(table.tenantId, table.invoiceId)]);

export const dunningNotices = pgTable("dunning_notices", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  invoiceId: uuid("invoice_id").notNull().references(() => invoices.id, { onDelete: "restrict" }),
  level: integer("level").notNull(),
  feeCents: integer("fee_cents").default(0).notNull(),
  interestCents: integer("interest_cents").default(0).notNull(),
  textSnapshot: text("text_snapshot").default("Mahnung").notNull(),
  status: dunningStatusEnum("status").default("draft").notNull(),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("dunning_notices_invoice_level_idx").on(table.invoiceId, table.level), index("dunning_notices_tenant_created_idx").on(table.tenantId, table.createdAt)]);

export const dunningPolicies = pgTable("dunning_policies", {
  tenantId: uuid("tenant_id").primaryKey().references(() => tenants.id, { onDelete: "cascade" }),
  graceDays: integer("grace_days").default(14).notNull(),
  intervalDays: integer("interval_days").default(14).notNull(),
  fee1Cents: integer("fee1_cents").default(0).notNull(),
  fee2Cents: integer("fee2_cents").default(0).notNull(),
  fee3Cents: integer("fee3_cents").default(0).notNull(),
  annualInterestBasisPoints: integer("annual_interest_basis_points").default(0).notNull(),
  text1: text("text1").default("Zahlungserinnerung: Bitte begleichen Sie die offene Rechnung.").notNull(),
  text2: text("text2").default("1. Mahnung: Bitte begleichen Sie die offene Rechnung.").notNull(),
  text3: text("text3").default("Weitere Mahnung: Bitte begleichen Sie die offene Rechnung.").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const donationReceipts = pgTable("donation_receipts", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  receiptNumber: serial("receipt_number").notNull(),
  memberId: uuid("member_id").references(() => members.id, { onDelete: "set null" }),
  donorName: text("donor_name").notNull(),
  donorAddress: text("donor_address").notNull(),
  donationType: donationTypeEnum("donation_type").notNull(),
  amountCents: integer("amount_cents").notNull(),
  receivedAt: text("received_at").notNull(),
  purpose: text("purpose").notNull(),
  valuationBasis: text("valuation_basis"),
  waiverConfirmed: boolean("waiver_confirmed").default(false).notNull(),
  status: donationReceiptStatusEnum("status").default("draft").notNull(),
  issuedAt: timestamp("issued_at", { withTimezone: true }),
  pdfObjectKey: text("pdf_object_key"),
  hashSha256: text("hash_sha256"),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("donation_receipts_number_idx").on(table.receiptNumber), index("donation_receipts_tenant_date_idx").on(table.tenantId, table.receivedAt)]);

export const sepaMandates = pgTable("sepa_mandates", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
  mandateReference: text("mandate_reference").notNull(),
  signedAt: text("signed_at").notNull(),
  debtorIbanEncrypted: text("debtor_iban_encrypted").notNull(),
  debtorBic: text("debtor_bic"),
  sequenceType: text("sequence_type").default("FRST").notNull(),
  status: mandateStatusEnum("status").default("active").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("sepa_mandates_tenant_reference_idx").on(table.tenantId, table.mandateReference), index("sepa_mandates_tenant_member_idx").on(table.tenantId, table.memberId)]);

export const bankImports = pgTable("bank_imports", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  financialAccountId: uuid("financial_account_id").notNull().references(() => financialAccounts.id, { onDelete: "restrict" }),
  fileName: text("file_name").notNull(),
  sourceFormat: text("source_format").notNull(),
  status: bankImportStatusEnum("status").default("imported").notNull(),
  importedByUserId: uuid("imported_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("bank_imports_tenant_created_idx").on(table.tenantId, table.createdAt)]);

export const bankTransactions = pgTable("bank_transactions", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  importId: uuid("import_id").notNull().references(() => bankImports.id, { onDelete: "cascade" }),
  transactionDate: text("transaction_date").notNull(),
  amountCents: integer("amount_cents").notNull(),
  counterpartyName: text("counterparty_name"),
  counterpartyIban: text("counterparty_iban"),
  reference: text("reference"),
  fingerprint: text("fingerprint").notNull(),
  matchedInvoiceId: uuid("matched_invoice_id").references(() => invoices.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("bank_transactions_tenant_fingerprint_idx").on(table.tenantId, table.fingerprint), index("bank_transactions_tenant_date_idx").on(table.tenantId, table.transactionDate), index("bank_transactions_tenant_invoice_idx").on(table.tenantId, table.matchedInvoiceId)]);

export const paymentAllocations = pgTable("payment_allocations", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  bankTransactionId: uuid("bank_transaction_id").notNull().references(() => bankTransactions.id, { onDelete: "restrict" }),
  invoiceId: uuid("invoice_id").notNull().references(() => invoices.id, { onDelete: "restrict" }),
  amountCents: integer("amount_cents").notNull(),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("payment_allocations_tenant_transaction_idx").on(table.tenantId, table.bankTransactionId), index("payment_allocations_tenant_invoice_idx").on(table.tenantId, table.invoiceId)]);

export const returnDebitCases = pgTable("return_debit_cases", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  bankTransactionId: uuid("bank_transaction_id").notNull().references(() => bankTransactions.id, { onDelete: "restrict" }),
  invoiceId: uuid("invoice_id").notNull().references(() => invoices.id, { onDelete: "restrict" }),
  reversedAmountCents: integer("reversed_amount_cents").notNull(),
  feeCents: integer("fee_cents").default(0).notNull(),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("return_debit_cases_transaction_idx").on(table.bankTransactionId), index("return_debit_cases_tenant_invoice_idx").on(table.tenantId, table.invoiceId)]);

export const financialBudgets = pgTable("financial_budgets", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  accountId: uuid("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  budgetYear: integer("budget_year").notNull(),
  plannedAmountCents: integer("planned_amount_cents").notNull(),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("financial_budgets_tenant_account_year_idx").on(table.tenantId, table.accountId, table.budgetYear), index("financial_budgets_tenant_year_idx").on(table.tenantId, table.budgetYear)]);

export const sepaExports = pgTable("sepa_exports", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  messageId: text("message_id").notNull(),
  dueDate: text("due_date").notNull(),
  xmlContent: text("xml_content").notNull(),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("sepa_exports_tenant_message_idx").on(table.tenantId, table.messageId), index("sepa_exports_tenant_created_idx").on(table.tenantId, table.createdAt)]);

export const sepaExportLines = pgTable("sepa_export_lines", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  exportId: uuid("export_id").notNull().references(() => sepaExports.id, { onDelete: "cascade" }),
  invoiceId: uuid("invoice_id").notNull().references(() => invoices.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("sepa_export_lines_invoice_idx").on(table.invoiceId), index("sepa_export_lines_tenant_export_idx").on(table.tenantId, table.exportId)]);

export type User = typeof users.$inferSelect;
export type Tenant = typeof tenants.$inferSelect;
export type TenantSettings = typeof tenantSettings.$inferSelect;
export type TenantMembership = typeof tenantMemberships.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type PlatformBillingRecord = typeof platformBillingRecords.$inferSelect;
export type Facility = typeof facilities.$inferSelect;
export type PricingZone = typeof pricingZones.$inferSelect;
export type Plot = typeof plots.$inferSelect;
export type Member = typeof members.$inferSelect;
export type Lease = typeof leases.$inferSelect;
export type LeaseParty = typeof leaseParties.$inferSelect;
export type SecurityDeposit = typeof securityDeposits.$inferSelect;
export type WaitlistEntry = typeof waitlistEntries.$inferSelect;
