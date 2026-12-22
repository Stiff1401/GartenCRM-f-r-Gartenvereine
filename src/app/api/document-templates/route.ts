import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { documentTemplates } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function GET() {
  const auth = await getCurrentAuth(); if (!auth?.activeTenant || !canAccessPermission(auth, "documents:read")) return new Response("Nicht berechtigt", { status: 403 });
  return Response.json(await db.select().from(documentTemplates).where(eq(documentTemplates.tenantId, auth.activeTenant.id)).orderBy(desc(documentTemplates.updatedAt)));
}

export async function POST(request: Request) {
  const auth = await getCurrentAuth(); if (!auth?.activeTenant || !canAccessPermission(auth, "documents:write")) return Response.json({ error: "Keine Berechtigung für Vorlagen." }, { status: 403 });
  let data: { id?: unknown; name?: unknown; kind?: unknown; subject?: unknown; bodyHtml?: unknown }; try { data = await request.json() as typeof data; } catch { return Response.json({ error: "Ungültige Eingabe." }, { status: 400 }); }
  if (typeof data.name !== "string" || data.name.trim().length < 2 || data.name.length > 120 || typeof data.bodyHtml !== "string" || data.bodyHtml.length < 1 || data.bodyHtml.length > 30000 || (data.subject !== undefined && (typeof data.subject !== "string" || data.subject.length > 250))) return Response.json({ error: "Name, Betreff oder Vorlagentext prüfen." }, { status: 400 });
  const values = { name: data.name.trim(), kind: typeof data.kind === "string" ? data.kind.slice(0, 40) : "general", subject: typeof data.subject === "string" ? data.subject.slice(0, 250) : null, bodyHtml: data.bodyHtml, updatedAt: new Date() };
  if (typeof data.id === "string" && /^[0-9a-f-]{36}$/i.test(data.id)) {
    const [row] = await db.update(documentTemplates).set(values).where(and(eq(documentTemplates.id, data.id), eq(documentTemplates.tenantId, auth.activeTenant.id))).returning({ id: documentTemplates.id });
    if (!row) return Response.json({ error: "Vorlage nicht gefunden." }, { status: 404 });
    await recordAuditLog({ tenantId: auth.activeTenant.id, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "update", entityType: "document_template", entityId: row.id, summary: `Dokumentvorlage „${values.name}“ aktualisiert.` });
    return Response.json(row);
  }
  const [row] = await db.insert(documentTemplates).values({ ...values, tenantId: auth.activeTenant.id, createdByUserId: auth.user.id }).returning({ id: documentTemplates.id });
  await recordAuditLog({ tenantId: auth.activeTenant.id, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "create", entityType: "document_template", entityId: row.id, summary: `Dokumentvorlage „${values.name}“ angelegt.` });
  return Response.json(row, { status: 201 });
}

export async function DELETE(request: Request) {
  const auth = await getCurrentAuth(); if (!auth?.activeTenant || !canAccessPermission(auth, "documents:write")) return new Response("Nicht berechtigt", { status: 403 });
  const id = new URL(request.url).searchParams.get("id") ?? ""; if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Vorlage nicht gefunden", { status: 404 }); const [row] = await db.delete(documentTemplates).where(and(eq(documentTemplates.id, id), eq(documentTemplates.tenantId, auth.activeTenant.id))).returning({ id: documentTemplates.id, name: documentTemplates.name });
  if (!row) return new Response("Vorlage nicht gefunden", { status: 404 });
  await recordAuditLog({ tenantId: auth.activeTenant.id, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "delete", entityType: "document_template", entityId: row.id, summary: `Dokumentvorlage „${row.name}“ gelöscht.` });
  return Response.json({ ok: true });
}
