import { PDFDocument, StandardFonts } from "pdf-lib";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { communicationBatches, dispatchItems, leaseParties, leases, plots } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";

const clean = (value: string) => value.replace(/<\/(p|div|li|h[1-6]|br)>/gi, "\n").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/[^\x20-\xff]/g, "?").replace(/[ \t]+/g, " ").trim();
const csv = (value: string) => `"${value.replaceAll('"', '""')}"`;
export async function GET(request: Request) {
  const auth = await getCurrentAuth(); if (!auth?.activeTenant || !canAccessPermission(auth, "documents:read")) return new Response("Nicht berechtigt", { status: 403 });
  const url = new URL(request.url); const id = url.searchParams.get("id") ?? ""; const format = url.searchParams.get("format") ?? "pdf"; if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Post-Sammelversand nicht gefunden", { status: 404 });
  const [batch] = await db.select().from(communicationBatches).where(and(eq(communicationBatches.id, id), eq(communicationBatches.tenantId, auth.activeTenant.id))).limit(1); if (!batch || batch.channel !== "post") return new Response("Post-Sammelversand nicht gefunden", { status: 404 });
  const [items, parties, leaseRows, plotRows] = await Promise.all([db.select().from(dispatchItems).where(and(eq(dispatchItems.batchId, id), eq(dispatchItems.tenantId, auth.activeTenant.id))), db.select().from(leaseParties).where(eq(leaseParties.tenantId, auth.activeTenant.id)), db.select().from(leases).where(eq(leases.tenantId, auth.activeTenant.id)), db.select().from(plots).where(eq(plots.tenantId, auth.activeTenant.id))]);
  const plotNumber = (memberId: string | null) => { const party = parties.find(row => row.memberId === memberId); const lease = leaseRows.find(row => row.id === party?.leaseId && row.status === "active"); return plotRows.find(row => row.id === lease?.plotId)?.plotNumber ?? ""; };
  const sorted = items.sort((a, b) => batch.sortBy === "postal" ? `${a.recipientPostalCode ?? ""}${a.recipientName}`.localeCompare(`${b.recipientPostalCode ?? ""}${b.recipientName}`, "de") : plotNumber(a.memberId).localeCompare(plotNumber(b.memberId), "de", { numeric: true }) || a.recipientName.localeCompare(b.recipientName, "de"));
  if (format === "csv") {
    const data = ["Name;Straße;PLZ;Ort;Parzelle", ...sorted.map(item => [item.recipientName, item.recipientStreet ?? "", item.recipientPostalCode ?? "", item.recipientCity ?? "", plotNumber(item.memberId)].map(csv).join(";"))].join("\r\n");
    return new Response(`\uFEFF${data}`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${batch.id}-adressetiketten.csv"`, "Cache-Control": "private, no-store" } });
  }
  const doc = await PDFDocument.create(); const regular = await doc.embedFont(StandardFonts.Helvetica); const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  for (const item of sorted) {
    const page = doc.addPage([595.28, 841.89]); let y = 585; page.drawText(clean(auth.activeTenant.name), { x: 56, y: 765, size: 9, font: regular }); page.drawLine({ start: { x: 56, y: 758 }, end: { x: 539, y: 758 }, thickness: 0.4 });
    page.drawText(clean(item.recipientName), { x: 56, y: 710, size: 11, font: bold }); if (item.recipientStreet) page.drawText(clean(item.recipientStreet), { x: 56, y: 694, size: 10, font: regular }); page.drawText(clean(`${item.recipientPostalCode ?? ""} ${item.recipientCity ?? ""}`.trim()), { x: 56, y: item.recipientStreet ? 678 : 694, size: 10, font: regular });
    page.drawText(clean(batch.title), { x: 56, y: 620, size: 16, font: bold });
    const draw = (value: string, size = 10, font = regular) => { page.drawText(value, { x: 56, y, size, font, maxWidth: 480, lineHeight: size + 4 }); y -= size + 8; };
    for (const line of clean(item.renderedHtml).split(/\n+/).flatMap(value => value.match(/.{1,78}(?:\s|$)/g) ?? [value]).slice(0, 40)) { if (y < 70) break; draw(line.trim()); }
    if (item.status === "printed") await db.update(dispatchItems).set({ status: "printed" }).where(eq(dispatchItems.id, item.id));
  }
  const bytes = await doc.save(); return new Response(new Blob([Buffer.from(bytes)]), { headers: { "Content-Type": "application/pdf", "Content-Length": String(bytes.byteLength), "Content-Disposition": `attachment; filename="${batch.id}-serienbriefe.pdf"`, "Cache-Control": "private, no-store" } });
}
