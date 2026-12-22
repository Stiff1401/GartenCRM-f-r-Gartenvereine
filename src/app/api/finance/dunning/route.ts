import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { dunningNotices, dunningPolicies, invoices, paymentAllocations, returnDebitCases } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "billing:write")) return Response.json({ error: "Keine Berechtigung für Mahnentwürfe." }, { status: 403 });
  let payload: { invoiceId?: unknown; noticeId?: unknown; markSent?: unknown }; try { payload = await request.json() as typeof payload; } catch { return Response.json({ error: "Ungültige Anfrage." }, { status: 400 }); }
  const tenantId = auth.activeTenant.id;
  if (payload.markSent === true && typeof payload.noticeId === "string" && /^[0-9a-f-]{36}$/i.test(payload.noticeId)) {
    const [notice] = await db.update(dunningNotices).set({ status: "sent" }).where(and(eq(dunningNotices.id, payload.noticeId), eq(dunningNotices.tenantId, tenantId), eq(dunningNotices.status, "draft"))).returning();
    if (!notice) return Response.json({ error: "Mahnentwurf nicht gefunden." }, { status: 404 });
    await recordAuditLog({ tenantId, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "status_change", entityType: "dunning_notice", entityId: notice.id, summary: `Mahnstufe ${notice.level} wurde als versandt markiert.` });
    return Response.json({ ok: true });
  }
  if (typeof payload.invoiceId !== "string" || !/^[0-9a-f-]{36}$/i.test(payload.invoiceId)) return Response.json({ error: "Rechnung auswählen." }, { status: 400 });
  const [invoice] = await db.select().from(invoices).where(and(eq(invoices.id, payload.invoiceId), eq(invoices.tenantId, tenantId))).limit(1);
  const [policy] = await db.select().from(dunningPolicies).where(eq(dunningPolicies.tenantId, tenantId)).limit(1);
  const rules=policy??{graceDays:14,intervalDays:14,fee1Cents:0,fee2Cents:0,fee3Cents:0,annualInterestBasisPoints:0,text1:"Zahlungserinnerung: Bitte begleichen Sie die offene Rechnung.",text2:"1. Mahnung: Bitte begleichen Sie die offene Rechnung.",text3:"Weitere Mahnung: Bitte begleichen Sie die offene Rechnung."};
  const today = new Date().toISOString().slice(0, 10);
  if (!invoice || (invoice.status !== "issued" && invoice.status !== "partially_paid") || !invoice.dueDate || invoice.dueDate >= today) return Response.json({ error: "Nur festgeschriebene und überfällige Rechnungen können gemahnt werden." }, { status: 409 });
  const overdueDays=Math.floor((Date.parse(`${today}T00:00:00Z`)-Date.parse(`${invoice.dueDate}T00:00:00Z`))/86400000);
  if(overdueDays<rules.graceDays)return Response.json({error:`Die Kulanzfrist von ${rules.graceDays} Tagen ist noch nicht abgelaufen.`},{status:409});
  const notices = await db.select().from(dunningNotices).where(and(eq(dunningNotices.invoiceId, invoice.id), eq(dunningNotices.tenantId, tenantId))).orderBy(desc(dunningNotices.level));
  const previous = notices[0];
  const level = previous ? previous.level + 1 : 1;
  if (level > 3) return Response.json({ error: "Die dritte Mahnstufe ist bereits angelegt." }, { status: 409 });
  if (previous && (previous.status !== "sent" || new Date().getTime() - previous.createdAt.getTime() < rules.intervalDays * 86400000)) return Response.json({ error: `Die vorherige Mahnung muss versandt und mindestens ${rules.intervalDays} Tage alt sein.` }, { status: 409 });
  const [[payments],[returnFees]]=await Promise.all([
    db.select({amount:sql<number>`coalesce(sum(${paymentAllocations.amountCents}),0)`}).from(paymentAllocations).where(and(eq(paymentAllocations.invoiceId,invoice.id),eq(paymentAllocations.tenantId,tenantId))),
    db.select({amount:sql<number>`coalesce(sum(${returnDebitCases.feeCents}),0)`}).from(returnDebitCases).where(and(eq(returnDebitCases.invoiceId,invoice.id),eq(returnDebitCases.tenantId,tenantId))),
  ]);
  const openCents=Math.max(0,invoice.totalAmountCents+Number(returnFees.amount)-Number(payments.amount));if(!openCents)return Response.json({error:"Rechnung ist bereits ausgeglichen."},{status:409});
  const feeCents=level===1?rules.fee1Cents:level===2?rules.fee2Cents:rules.fee3Cents;
  const interestCents=Math.floor(openCents*rules.annualInterestBasisPoints*overdueDays/(10000*365));
  const textSnapshot=level===1?rules.text1:level===2?rules.text2:rules.text3;
  try {
    const [notice] = await db.insert(dunningNotices).values({ tenantId, invoiceId: invoice.id, level, feeCents, interestCents, textSnapshot, status: "draft", createdByUserId: auth.user.id }).returning();
    await recordAuditLog({ tenantId, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "create", entityType: "dunning_notice", entityId: notice.id, summary: `Mahnstufe ${level} für Rechnung ${invoice.invoiceNumber} als Entwurf angelegt.` });
    return Response.json({ ok: true, level });
  } catch { return Response.json({ error: "Diese Mahnstufe existiert bereits." }, { status: 409 }); }
}
