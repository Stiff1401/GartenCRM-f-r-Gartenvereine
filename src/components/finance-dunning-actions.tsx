"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function FinanceDunningActions({ invoiceId, noticeId, status }: { invoiceId: string; noticeId: string | null; status: "draft" | "sent" | "cancelled" | null }) {
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState(""); const router = useRouter();
  async function send(payload: { invoiceId?: string; noticeId?: string; markSent?: boolean }) { setBusy(true); setMessage(""); try { const response = await fetch("/api/finance/dunning", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }); const result = await response.json() as { error?: string }; if (!response.ok) throw new Error(result.error ?? "Aktion fehlgeschlagen."); setMessage("Gespeichert."); router.refresh(); } catch (error) { setMessage(error instanceof Error ? error.message : "Aktion fehlgeschlagen."); } finally { setBusy(false); } }
  return <div className="flex flex-wrap items-center gap-2">{status === "draft" && noticeId ? <button type="button" disabled={busy} onClick={() => send({ noticeId, markSent: true })} className="rounded border px-3 py-1.5 text-xs">Als versandt markieren</button> : status !== "sent" && <button type="button" disabled={busy} onClick={() => send({ invoiceId })} className="rounded bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white">Mahnung {noticeId ? "nächste Stufe" : "als Entwurf"}</button>}{message && <span role="status" className="text-xs">{message}</span>}</div>;
}
