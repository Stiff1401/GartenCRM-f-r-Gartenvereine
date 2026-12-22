export type RoleKey =
  | "board_admin"
  | "treasurer"
  | "secretary"
  | "utility_warden"
  | "garden_advisor"
  | "maintenance_warden"
  | "member_portal";

export const PERMISSIONS = [
  "tenant.settings:read",
  "tenant.settings:write",
  "tenant.users:manage",
  "facilities:read",
  "facilities:write",
  "plots:read",
  "plots:write",
  "members:read_full",
  "members:read_contact",
  "members:write",
  "leases:read",
  "leases:write",
  "inspections:read",
  "inspections:write",
  "valuations:read",
  "valuations:write",
  "meters:read",
  "meters:write",
  "work_duties:read",
  "work_duties:write",
  "billing:read",
  "billing:write",
  "finance.ledger:read",
  "finance.ledger:write",
  "finance.sepa:manage",
  "documents:read",
  "documents:write",
  "audit:read",
  "gdpr:manage",
  "calendar:manage",
  "portal:self_service",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export interface RoleDefinition {
  key: RoleKey;
  label: string;
  description: string;
  permissions: Permission[];
}

export const ROLE_DEFINITIONS: Record<RoleKey, RoleDefinition> = {
  board_admin: {
    key: "board_admin",
    label: "Vorstand / Vereins-Admin",
    description:
      "Vollzugriff auf alle Vereinsfunktionen, Einstellungen, Rollen und GoBD/DSGVO-Werkzeuge.",
    permissions: [...PERMISSIONS],
  },
  treasurer: {
    key: "treasurer",
    label: "Kassenwart",
    description:
      "Vollzugriff auf Finanzen, SKR42/49-EÜR, Abrechnung, SEPA-Lastschriften, Mahnwesen und Zahlungsabgleich.",
    permissions: [
      "tenant.settings:read",
      "facilities:read",
      "plots:read",
      "members:read_full",
      "leases:read",
      "valuations:read",
      "meters:read",
      "work_duties:read",
      "billing:read",
      "billing:write",
      "finance.ledger:read",
      "finance.ledger:write",
      "finance.sepa:manage",
      "documents:read",
      "documents:write",
      "audit:read",
      "calendar:manage",
    ],
  },
  secretary: {
    key: "secretary",
    label: "Schriftführer",
    description:
      "Verwaltung von Mitgliedern, Warteliste, Pachtverträgen, Dokumentvorlagen, Terminen und Protokollen.",
    permissions: [
      "tenant.settings:read",
      "facilities:read",
      "facilities:write",
      "plots:read",
      "plots:write",
      "members:read_full",
      "members:write",
      "leases:read",
      "leases:write",
      "inspections:read",
      "valuations:read",
      "work_duties:read",
      "documents:read",
      "documents:write",
      "calendar:manage",
    ],
  },
  utility_warden: {
    key: "utility_warden",
    label: "Wasser- / Stromwart",
    description:
      "Zählerverwaltung, mobile Ablesung, Zählerwechsel und Schwundkontrolle. Kein Zugriff auf Bank- oder Finanzdaten.",
    permissions: [
      "facilities:read",
      "plots:read",
      "members:read_contact",
      "meters:read",
      "meters:write",
    ],
  },
  garden_advisor: {
    key: "garden_advisor",
    label: "Gartenfachberater",
    description:
      "Gartenbegehungen, Mängelprotokolle mit Fotos und Wertermittlungen. Kein Zugriff auf Bank- oder Finanzdaten.",
    permissions: [
      "facilities:read",
      "plots:read",
      "members:read_contact",
      "leases:read",
      "inspections:read",
      "inspections:write",
      "valuations:read",
      "valuations:write",
      "documents:read",
      "calendar:manage",
    ],
  },
  maintenance_warden: {
    key: "maintenance_warden",
    label: "Bau- / Wegeobmann",
    description:
      "Planung von Arbeitseinsätzen, mobile Anwesenheitserfassung und Pflege von Gemeinschaftsanlagen.",
    permissions: [
      "facilities:read",
      "plots:read",
      "members:read_contact",
      "inspections:read",
      "work_duties:read",
      "work_duties:write",
      "documents:read",
      "calendar:manage",
    ],
  },
  member_portal: {
    key: "member_portal",
    label: "Mitgliederportal",
    description: "Eigene Vereinsdaten, Verträge, Rechnungen, Dokumente, Ablesungen und Arbeitsstunden.",
    permissions: ["portal:self_service"],
  },
};

export function getEffectivePermissions(
  roleKey: RoleKey,
  customPermissions?: string[] | null
): Set<Permission> {
  const base = ROLE_DEFINITIONS[roleKey]?.permissions ?? [];
  const merged = new Set<Permission>(base);
  if (customPermissions) {
    for (const perm of customPermissions) {
      if ((PERMISSIONS as readonly string[]).includes(perm)) {
        merged.add(perm as Permission);
      }
    }
  }
  return merged;
}

export function hasPermission(
  roleKey: RoleKey,
  permission: Permission,
  customPermissions?: string[] | null
): boolean {
  return getEffectivePermissions(roleKey, customPermissions).has(permission);
}
