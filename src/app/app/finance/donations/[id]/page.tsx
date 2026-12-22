export const instant = false;
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { donationReceipts, tenantSettings } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { FinancePrintButton } from "@/components/finance-print-button";
import { FinanceDonationCertificateActions } from "@/components/finance-donation-certificate-actions";

export default async function DonationReceiptPreview({ params }: { params: Promise<{ id: string }> }) {
  const auth = await getCurrentAuth(); if (!auth?.activeTenant || !canAccessPermission(auth, "finance.ledger:read")) notFound();
  const { id } = await params; const tenantId = auth.activeTenant.id;
  const [receipt] = await db.select().from(donationReceipts).where(and(eq(donationReceipts.id, id), eq(donationReceipts.tenantId, tenantId))).limit(1);
  if (!receipt) notFound(); const [settings] = await db.select().from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
  const euro = (receipt.amountCents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
  return <main className="mx-auto max-w-3xl space-y-5 p-6"><div className="flex items-center justify-between print:hidden"><a href="/app/finance" className="text-sm text-emerald-800 underline">Zurück zur Finanzverwaltung</a>{receipt.status === "draft" && <FinancePrintButton/>}</div><article className="space-y-5 border bg-white p-8 print:border-0 print:p-0">
    <div className="border-b pb-4"><h1 className="text-2xl font-bold">Zuwendungsbestätigung · SP-{receipt.receiptNumber}</h1><p className="mt-1 text-sm text-slate-600">Status: {receipt.status}</p>{receipt.pdfObjectKey && <a className="mt-2 inline-block text-sm text-emerald-800 underline print:hidden" href={`/api/finance/documents?id=${receipt.id}&type=donation`} target="_blank" rel="noreferrer">Archivierte unterschriebene PDF öffnen</a>}</div>
    <section><h2 className="font-semibold">Zuwendungsempfänger</h2><p>{settings?.legalName ?? auth.activeTenant.name}</p><p>{settings?.street ?? "Vereinsanschrift fehlt"}</p><p>{[settings?.postalCode, settings?.city].filter(Boolean).join(" ") || "PLZ / Ort fehlen"}</p><p className="mt-2 text-sm text-slate-600">Finanzamt: {settings?.exemptionNoticeAuthority || "nicht hinterlegt"} · Steuernummer: {settings?.taxNumber || "nicht hinterlegt"} · Bescheiddatum: {settings?.exemptionNoticeDate || "nicht hinterlegt"}</p><p className="text-sm text-slate-600">Steuerbegünstigter Zweck: {settings?.exemptionNoticePurpose || "nicht hinterlegt"}</p></section>
    <section><h2 className="font-semibold">Zuwendender</h2><p>{receipt.donorName}</p><p className="whitespace-pre-line">{receipt.donorAddress}</p></section>
    <dl className="grid grid-cols-2 gap-3 border-y py-4 text-sm"><dt>Art der Zuwendung</dt><dd>{receipt.donationType === "money" ? "Geldzuwendung" : receipt.donationType === "in_kind" ? "Sachzuwendung" : "Aufwandsverzicht"}</dd><dt>Datum</dt><dd>{receipt.receivedAt}</dd><dt>Betrag / Wert</dt><dd className="font-semibold">{euro}</dd><dt>Verwendungszweck</dt><dd>{receipt.purpose}</dd>{receipt.donationType === "in_kind" && <><dt>Bewertungsgrundlage</dt><dd>{receipt.valuationBasis || "Fehlt"}</dd></>}</dl>
    {receipt.hashSha256 && <p className="break-all text-xs text-slate-500">SHA-256 archivierte unterschriebene PDF: {receipt.hashSha256}</p>}
    <p className="text-xs text-slate-500">Für die elektronische Ausstellung ohne eigenhändige Unterschrift wäre ein vom Verein beim Finanzamt angemeldetes und gesichertes Verfahren nötig. Dieser Ablauf archiviert deshalb die unterschriebene PDF-Datei.</p>
    <p className="text-sm">Amtliche Grundlage: <a className="text-emerald-800 underline" href="https://amtliche-handbuecher.bundesfinanzministerium.de/esth/2025/B-Anhaenge/Anhang-37/I/inhalt.html" target="_blank" rel="noreferrer">BMF EStH 2025, Anhang 37 I</a></p>
  </article>
  {receipt.status === "draft" && canAccessPermission(auth, "finance.ledger:write") && <FinanceDonationCertificateActions receiptId={receipt.id}/>}
  </main>;
}
