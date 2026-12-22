import { db } from "@/db";
import { dunningPolicies } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "billing:write")) return Response.json({ error: "Keine Berechtigung für Mahnregeln." }, { status: 403 });
  let data: Record<string, unknown>; try { data = await request.json() as Record<string, unknown>; } catch { return Response.json({ error: "Ungültige Anfrage." }, { status: 400 }); }
  const integer = (key: string, min: number, max: number) => Number.isInteger(data[key]) && Number(data[key]) >= min && Number(data[key]) <= max;
  if (!integer("graceDays", 0, 90) || !integer("intervalDays", 1, 90) || !integer("fee1Cents", 0, 100000) || !integer("fee2Cents", 0, 100000) || !integer("fee3Cents", 0, 100000) || !integer("annualInterestBasisPoints", 0, 2000) || [1,2,3].some(n => typeof data[`text${n}`] !== "string" || String(data[`text${n}`]).trim().length < 5 || String(data[`text${n}`]).length > 1000)) return Response.json({ error: "Mahnregeln prüfen: Tage, Gebühren, Zinssatz oder Vorlagentext sind ungültig." }, { status: 400 });
  const values = { tenantId: auth.activeTenant.id, graceDays: Number(data.graceDays), intervalDays: Number(data.intervalDays), fee1Cents: Number(data.fee1Cents), fee2Cents: Number(data.fee2Cents), fee3Cents: Number(data.fee3Cents), annualInterestBasisPoints: Number(data.annualInterestBasisPoints), text1: String(data.text1).trim(), text2: String(data.text2).trim(), text3: String(data.text3).trim(), updatedAt: new Date() };
  await db.insert(dunningPolicies).values(values).onConflictDoUpdate({ target: dunningPolicies.tenantId, set: values });
  await recordAuditLog({ tenantId: auth.activeTenant.id, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "update", entityType: "dunning_policy", entityId: auth.activeTenant.id, summary: "Mahnfristen, Gebühren, Verzugszinssatz und Textvorlagen aktualisiert." });
  return Response.json({ ok: true });
}
