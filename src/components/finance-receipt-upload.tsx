"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function FinanceReceiptUpload({ transactionId, hasReceipt, locked }: { transactionId: string; hasReceipt: boolean; locked: boolean }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try { const response = await fetch("/api/finance/receipts", { method: "POST", body: new FormData(event.currentTarget) }); const result = await response.json() as { error?: string }; if (!response.ok) throw new Error(result.error ?? "Upload fehlgeschlagen."); setMessage("Beleg gespeichert."); router.refresh(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Upload fehlgeschlagen."); }
    finally { setBusy(false); }
  }
  return <div className="mt-1 text-xs">{hasReceipt && <a className="text-emerald-700 underline" href={`/api/finance/receipts?id=${transactionId}`} target="_blank" rel="noreferrer">Beleg öffnen</a>}{!locked && <form onSubmit={submit} className="mt-1 flex flex-wrap items-center gap-1"><input type="hidden" name="transactionId" value={transactionId}/><input aria-label="Belegdatei" name="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" required className="max-w-48 text-[11px]"/><button disabled={busy} className="rounded border px-2 py-1">{busy ? "Lädt…" : hasReceipt ? "Ersetzen" : "Beleg hochladen"}</button>{message && <span role="status">{message}</span>}</form>}</div>;
}
