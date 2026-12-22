import { createHash, randomUUID } from "node:crypto";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents, facilities, members, plots } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { createS3Client } from "@/lib/infra";
import { recordAuditLog } from "@/lib/audit";

const MAX_FILE = 15 * 1024 * 1024;
const UUID = /^[0-9a-f-]{36}$/i;
const TYPES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp", "text/plain", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]);
const bucket = () => process.env.S3_BUCKET ?? "garten-crm";
function canSeeBoardDocs(auth: NonNullable<Awaited<ReturnType<typeof getCurrentAuth>>>) { return auth.user.isSuperAdmin || ["board_admin", "secretary", "treasurer"].includes(auth.activeMembership?.roleKey ?? ""); }

export async function POST(request: Request) {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "documents:write")) return Response.json({ error: "Keine Berechtigung für Dokumente." }, { status: 403 });
  const form = await request.formData(); const file = form.get("file"); const title = String(form.get("title") ?? "").trim(); const category = String(form.get("category") ?? "").trim(); const visibility = String(form.get("visibility") ?? "board");
  if (!(file instanceof File) || file.size < 1 || file.size > MAX_FILE || !TYPES.has(file.type) || title.length < 2 || title.length > 180 || category.length < 2 || category.length > 80 || !["board", "shared"].includes(visibility)) return Response.json({ error: "Datei, Titel, Kategorie oder Sichtbarkeit prüfen (max. 15 MB)." }, { status: 400 });
  const tenantId = auth.activeTenant.id; const bytes = new Uint8Array(await file.arrayBuffer()); const hashSha256 = createHash("sha256").update(bytes).digest("hex"); const id = randomUUID(); const ext = file.name.split(".").pop()?.replace(/[^a-z0-9]/gi, "").slice(0, 8) || "bin"; const objectKey = `${tenantId}/documents/${id}.${ext}`;
  const ref = async (value: FormDataEntryValue | null, kind: "member" | "plot" | "facility") => {
    if (typeof value !== "string" || !value) return null;
    if (!UUID.test(value)) return null;
    const table = kind === "member" ? members : kind === "plot" ? plots : facilities;
    const [row] = await db.select({ id: table.id }).from(table).where(and(eq(table.id, value), eq(table.tenantId, tenantId))).limit(1);
    return row?.id ?? null;
  };
  const [memberId, plotId, facilityId] = await Promise.all([ref(form.get("memberId"), "member"), ref(form.get("plotId"), "plot"), ref(form.get("facilityId"), "facility")]);
  if ((form.get("memberId") && !memberId) || (form.get("plotId") && !plotId) || (form.get("facilityId") && !facilityId)) return Response.json({ error: "Zuordnung gehört nicht zu diesem Verein." }, { status: 400 });
  await createS3Client().send(new PutObjectCommand({ Bucket: bucket(), Key: objectKey, Body: bytes, ContentType: file.type, ServerSideEncryption: "AES256" }));
  const [created] = await db.insert(documents).values({ id, tenantId, title, category, fileName: file.name.slice(0, 255), contentType: file.type, fileSize: file.size, objectKey, hashSha256, visibility: visibility as "board" | "shared", memberId, plotId, facilityId, uploadedByUserId: auth.user.id }).returning({ id: documents.id });
  await recordAuditLog({ tenantId, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "create", entityType: "document", entityId: created.id, summary: `Dokument ${title} (${file.name}) hochgeladen.` });
  return Response.json({ id: created.id });
}

export async function GET(request: Request) {
  const auth = await getCurrentAuth(); if (!auth?.activeTenant || !canAccessPermission(auth, "documents:read")) return new Response("Nicht berechtigt", { status: 403 });
  const id = new URL(request.url).searchParams.get("id"); if (!id) { const rows = await db.select().from(documents).where(eq(documents.tenantId, auth.activeTenant.id)).orderBy(desc(documents.createdAt)).limit(500); return Response.json({ documents: rows.filter(row => row.visibility === "shared" || canSeeBoardDocs(auth)) }); }
  if (!UUID.test(id)) return new Response("Dokument nicht gefunden", { status: 404 });
  const [document] = await db.select().from(documents).where(and(eq(documents.id, id), eq(documents.tenantId, auth.activeTenant.id))).limit(1);
  if (!document || (document.visibility === "board" && !canSeeBoardDocs(auth))) return new Response("Dokument nicht gefunden", { status: 404 });
  const object = await createS3Client().send(new GetObjectCommand({ Bucket: bucket(), Key: document.objectKey })); if (!object.Body) return new Response("Dokument nicht gefunden", { status: 404 });
  const bytes = await object.Body.transformToByteArray(); if (createHash("sha256").update(bytes).digest("hex") !== document.hashSha256) return new Response("Dokumentintegrität konnte nicht bestätigt werden", { status: 409 });
  return new Response(new Blob([Buffer.from(bytes)]), { headers: { "Content-Type": document.contentType, "Content-Length": String(bytes.byteLength), "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(document.fileName)}`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
