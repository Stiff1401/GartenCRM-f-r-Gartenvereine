import { createHash } from "node:crypto";
import nodemailer from "nodemailer";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { communicationBatches, dispatchItems, documentTemplates, documents, facilities, invoices, leaseParties, leases, members, plots, sepaMandates, tenantSettings } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { createS3Client } from "@/lib/infra";
import { recordAuditLog } from "@/lib/audit";

const bucket = () => process.env.S3_BUCKET ?? "garten-crm";
const esc = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const fill = (source: string, values: Record<string, string>) => source.replace(/{{\s*([a-zA-Z0-9_.]+)\s*}}/g, (_match, key: string) => esc(values[key] ?? ""));

export async function GET() {
  const auth = await getCurrentAuth(); if (!auth?.activeTenant || !canAccessPermission(auth, "documents:read")) return new Response("Nicht berechtigt", { status: 403 });
  const rows = await db.select().from(communicationBatches).where(eq(communicationBatches.tenantId, auth.activeTenant.id));
  const ids = rows.map(row => row.id); const items = ids.length ? await db.select().from(dispatchItems).where(and(eq(dispatchItems.tenantId, auth.activeTenant.id), inArray(dispatchItems.batchId, ids))) : [];
  return Response.json(rows.map(row => ({ ...row, counts: Object.fromEntries(["queued", "sent", "failed", "printed"].map(status => [status, items.filter(item => item.batchId === row.id && item.status === status).length])) })));
}

export async function POST(request: Request) {
  const auth = await getCurrentAuth(); if (!auth?.activeTenant || !canAccessPermission(auth, "documents:write")) return Response.json({ error: "Keine Berechtigung für den Versand." }, { status: 403 });
  let data: { title?: unknown; channel?: unknown; templateId?: unknown; subject?: unknown; bodyHtml?: unknown; memberIds?: unknown; sortBy?: unknown; attachmentIds?: unknown }; try { data = await request.json() as typeof data; } catch { return Response.json({ error: "Ungültige Eingabe." }, { status: 400 }); }
  if (typeof data.title !== "string" || data.title.trim().length < 2 || data.title.length > 150 || !["email", "post"].includes(String(data.channel))) return Response.json({ error: "Titel und Versandart prüfen." }, { status: 400 });
  const tenantId = auth.activeTenant.id; const channel = data.channel as "email" | "post"; let template: typeof documentTemplates.$inferSelect | undefined;
  if (typeof data.templateId === "string" && /^[0-9a-f-]{36}$/i.test(data.templateId)) template = (await db.select().from(documentTemplates).where(and(eq(documentTemplates.id, data.templateId), eq(documentTemplates.tenantId, tenantId))).limit(1))[0];
  const bodyHtml = template?.bodyHtml ?? (typeof data.bodyHtml === "string" ? data.bodyHtml : ""); const subject = template?.subject ?? (typeof data.subject === "string" ? data.subject : "");
  if (!bodyHtml || bodyHtml.length > 30000 || (channel === "email" && (!subject || subject.length > 250))) return Response.json({ error: "Vorlageninhalt oder Betreff fehlt bzw. ist zu lang." }, { status: 400 });
  const ids = Array.isArray(data.memberIds) ? [...new Set(data.memberIds.filter((id): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id)))].slice(0, 500) : [];
  const allMembers = await db.select().from(members).where(eq(members.tenantId, tenantId));
  const picked = ids.length ? allMembers.filter(member => ids.includes(member.id)) : allMembers;
  if (ids.length && picked.length !== ids.length) return Response.json({ error: "Empfängerauswahl enthält Mitglieder eines anderen Vereins." }, { status: 400 });
  const recipients = picked.filter(member => channel === "email" ? member.email && member.preferredDispatch === "email" : member.preferredDispatch === "post" || !member.email);
  if (!recipients.length) return Response.json({ error: channel === "email" ? "Keine ausgewählten Mitglieder mit E-Mail-Versandpräferenz und Adresse." : "Keine ausgewählten Mitglieder für Postversand." }, { status: 409 });
  const [parties, allLeases, allPlots, gardens, memberInvoices, mandates] = await Promise.all([db.select().from(leaseParties).where(eq(leaseParties.tenantId, tenantId)), db.select().from(leases).where(eq(leases.tenantId, tenantId)), db.select().from(plots).where(eq(plots.tenantId, tenantId)), db.select().from(facilities).where(eq(facilities.tenantId, tenantId)), db.select().from(invoices).where(eq(invoices.tenantId, tenantId)), db.select().from(sepaMandates).where(and(eq(sepaMandates.tenantId, tenantId), eq(sepaMandates.status, "active")))]);
  const render = (member: typeof recipients[number]) => {
    const party = parties.find(row => row.memberId === member.id); const lease = allLeases.find(row => row.id === party?.leaseId && row.status === "active"); const plot = allPlots.find(row => row.id === lease?.plotId); const garden = gardens.find(row => row.id === plot?.facilityId);
    const invoice = memberInvoices.filter(row => row.memberId === member.id).sort((a, b) => b.issueDate.localeCompare(a.issueDate))[0]; const mandate = mandates.find(row => row.memberId === member.id);
    return fill(bodyHtml, { "member.fullName": `${member.firstName} ${member.lastName}`, "member.firstName": member.firstName, "member.lastName": member.lastName, "member.memberNumber": member.memberNumber ?? "", "member.street": member.street ?? "", "member.postalCode": member.postalCode ?? "", "member.city": member.city ?? "", "plot.number": plot?.plotNumber ?? "", "plot.facility": garden?.name ?? "", "invoice.number": invoice?.invoiceNumber ?? "", "invoice.totalFormatted": invoice ? (invoice.totalAmountCents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" }) : "", "sepa.mandateRef": mandate?.mandateReference ?? "", "tenant.name": auth.activeTenant!.name });
  };
  const attachmentIds = Array.isArray(data.attachmentIds) ? [...new Set(data.attachmentIds.filter((id): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id)))].slice(0, 5) : [];
  const attachmentRows = attachmentIds.length ? await db.select().from(documents).where(and(eq(documents.tenantId, tenantId), inArray(documents.id, attachmentIds))) : [];
  if (attachmentRows.length !== attachmentIds.length) return Response.json({ error: "Mindestens ein Anhang gehört nicht zu diesem Verein." }, { status: 400 });
  const canAttachBoardDocument = auth.user.isSuperAdmin || ["board_admin", "secretary", "treasurer"].includes(auth.activeMembership?.roleKey ?? "");
  if (!canAttachBoardDocument && attachmentRows.some(row => row.visibility === "board")) return Response.json({ error: "Mindestens ein Vorstandsdokument darf nicht als Anhang verwendet werden." }, { status: 403 });
  if (channel === "email" && attachmentRows.reduce((sum, row) => sum + row.fileSize, 0) > 20 * 1024 * 1024) return Response.json({ error: "Die ausgewählten Anhänge überschreiten zusammen 20 MB." }, { status: 413 });
  if (channel === "email" && recipients.length > 100) return Response.json({ error: "Ein E-Mail-Lauf ist auf 100 Empfänger begrenzt. Bitte die Empfängerauswahl aufteilen." }, { status: 413 });
  const [settings] = channel === "email" ? await db.select().from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1) : [undefined];
  const attachments = channel === "email" ? await Promise.all(attachmentRows.map(async row => { const object = await createS3Client().send(new GetObjectCommand({ Bucket: bucket(), Key: row.objectKey })); if (!object.Body) throw new Error(`Anhang ${row.fileName} fehlt im Speicher.`); const bytes = await object.Body.transformToByteArray(); if (createHash("sha256").update(bytes).digest("hex") !== row.hashSha256) throw new Error(`Anhang ${row.fileName} hat einen ungültigen Integritätsnachweis.`); return { filename: row.fileName.replace(/[\\/\r\n"]/g, "_"), content: Buffer.from(bytes), contentType: row.contentType }; })) : [];
  const batch = (await db.insert(communicationBatches).values({ tenantId, title: data.title.trim(), channel, templateId: template?.id ?? null, subject: subject || null, bodyHtml, sortBy: data.sortBy === "postal" ? "postal" : "plot", attachmentDocumentIds: attachmentIds, createdByUserId: auth.user.id }).returning())[0];
  const queued = await db.insert(dispatchItems).values(recipients.map(member => ({ tenantId, batchId: batch.id, memberId: member.id, recipientName: `${member.firstName} ${member.lastName}`, recipientEmail: channel === "email" ? member.email : null, recipientStreet: member.street, recipientPostalCode: member.postalCode, recipientCity: member.city, renderedHtml: render(member), status: channel === "post" ? "printed" as const : "queued" as const }))).returning();
  let sent = 0; let failed = 0;
  if (channel === "email") {
    if (!settings?.smtpHost || !settings.smtpFromEmail) { await db.update(dispatchItems).set({ status: "failed", error: "SMTP-Absender und Server sind nicht konfiguriert." }).where(eq(dispatchItems.batchId, batch.id)); failed = queued.length; }
    else {
      const transport = nodemailer.createTransport({ host: settings.smtpHost, port: settings.smtpPort ?? 587, secure: settings.smtpPort === 465, requireTLS: settings.smtpPort !== 465, auth: settings.smtpUser ? { user: settings.smtpUser, pass: settings.smtpPasswordEncrypted ? decryptSecret(settings.smtpPasswordEncrypted) : "" } : undefined, connectionTimeout: 15000, greetingTimeout: 10000, socketTimeout: 30000 });
      for (const item of queued) {
        try { await transport.sendMail({ from: { name: settings.smtpFromName ?? auth.activeTenant.name, address: settings.smtpFromEmail }, to: item.recipientEmail!, subject: fill(subject, { "member.fullName": item.recipientName, "tenant.name": auth.activeTenant.name }), html: item.renderedHtml, attachments }); await db.update(dispatchItems).set({ status: "sent", sentAt: new Date(), error: null }).where(eq(dispatchItems.id, item.id)); sent++; }
        catch (error) { const reason = error instanceof Error ? error.message.slice(0, 500) : "SMTP-Versand fehlgeschlagen."; await db.update(dispatchItems).set({ status: "failed", error: reason }).where(eq(dispatchItems.id, item.id)); failed++; }
      }
      transport.close();
    }
  }
  await recordAuditLog({ tenantId, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "create", entityType: "communication_batch", entityId: batch.id, summary: `${channel === "email" ? "E-Mail" : "Post-Sammelversand"} „${batch.title}“: ${recipients.length} Empfänger, ${sent} versandt, ${failed} Fehler.` });
  return Response.json({ id: batch.id, recipients: recipients.length, sent, failed, channel });
}
