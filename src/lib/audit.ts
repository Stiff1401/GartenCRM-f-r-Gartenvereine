import { db } from "@/db";
import { auditLogs } from "@/db/schema";

export type AuditAction =
  | "create"
  | "update"
  | "delete"
  | "login"
  | "status_change"
  | "permission_change"
  | "export";

export interface RecordAuditInput {
  tenantId?: string | null;
  actorUserId?: string | null;
  actorEmail?: string | null;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  summary: string;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
  ipAddress?: string | null;
}

export async function recordAuditLog(input: RecordAuditInput): Promise<void> {
  await db.insert(auditLogs).values({
    tenantId: input.tenantId ?? null,
    actorUserId: input.actorUserId ?? null,
    actorEmail: input.actorEmail ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    summary: input.summary,
    beforeData: input.beforeData ?? null,
    afterData: input.afterData ?? null,
    ipAddress: input.ipAddress ?? null,
  });
}
