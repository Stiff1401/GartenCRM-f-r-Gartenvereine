"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function FinanceDonationCertificateActions({ receiptId }: { receiptId: string }) {
  const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false); const router = useRouter();
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try { const response = await fetch("/api/finance/donation-certificate", { method: "POST", body: new FormData(event.currentTarget) }); const result = await response.json() as { error?: string }; if (!response.ok) throw new Error(result.error ?? "Spendenbestätigung konnte nicht festgeschrieben werden."); setMessage("Unterschriebene PDF archiviert und Beleg festgeschrieben."); router.refresh(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Festschreibung fehlgeschlagen."); }
    finally { setBusy(false); }
  }
  return <section className="space-y-3 rounded-lg border p-4 print:hidden"><h2 className="font-semibold">Amtliche Vorlage und Festschreibung</h2><p className="text-xs text-slate-600">Vorlage herunterladen, vom vertretungsberechtigten Verein unterschreiben lassen und anschließend die unterschriebene PDF-Datei archivieren.</p><a className="inline-block rounded border px-3 py-2 text-sm text-emerald-800 underline" href={`/api/finance/donation-certificate?id=${receiptId}`}>BMF-Vorlage als PDF herunterladen</a><form onSubmit={submit} className="flex flex-wrap items-end gap-2"><input type="hidden" name="receiptId" value={receiptId}/><label className="text-xs">Unterschriebene PDF-Datei (max. 8 MB)<input required type="file" name="file" accept="application/pdf,.pdf" className="mt-1 block max-w-full text-xs"/></label><button disabled={busy} className="rounded bg-emerald-700 px-3 py-2 text-sm font-semibold text-white">{busy ? "Archiviert…" : "Unterschrift archivieren und festschreiben"}</button></form>{message && <p role="status" className="text-sm text-slate-600">{message}</p>}</section>;
}
