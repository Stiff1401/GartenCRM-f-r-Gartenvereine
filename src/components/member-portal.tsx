"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Profile = { street: string; postalCode: string; city: string; phone: string; preferredDispatch: "email" | "post" };
type MeterOption = { id: string; meterNumber: string; type: string; unit: string; plotLabel: string; latestValue: string | null };

export function MemberPortalForms({ profile, meters }: { profile: Profile; meters: MeterOption[] }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/portal/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(form)) });
    const result = await response.json().catch(() => ({})); setBusy(false);
    if (!response.ok) { setMessage(result.error ?? "Speichern fehlgeschlagen."); return; }
    setMessage("Kontaktdaten gespeichert."); router.refresh();
  }

  async function submitReading(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    const response = await fetch("/api/portal/readings", { method: "POST", body: new FormData(event.currentTarget) });
    const result = await response.json().catch(() => ({})); setBusy(false);
    if (!response.ok) { setMessage(result.error ?? "Ablesung konnte nicht gespeichert werden."); return; }
    setMessage("Zählerstand wurde an den Verein übermittelt."); event.currentTarget.reset(); router.refresh();
  }

  return <div className="space-y-6">
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Kontaktdaten</h2>
      <p className="mt-1 text-sm text-slate-500">Deine E-Mail-Adresse ist zugleich die Kontoanmeldung und kann hier nicht geändert werden.</p>
      <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={saveProfile}>
        <label className="text-sm text-slate-700">Straße und Hausnummer<input name="street" defaultValue={profile.street} maxLength={180} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
        <label className="text-sm text-slate-700">Telefon<input name="phone" defaultValue={profile.phone} maxLength={80} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
        <label className="text-sm text-slate-700">Postleitzahl<input name="postalCode" defaultValue={profile.postalCode} maxLength={16} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
        <label className="text-sm text-slate-700">Ort<input name="city" defaultValue={profile.city} maxLength={120} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
        <label className="text-sm text-slate-700 sm:col-span-2">Bevorzugter Versand<select name="preferredDispatch" defaultValue={profile.preferredDispatch} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="email">E-Mail</option><option value="post">Briefpost</option></select></label>
        <button disabled={busy} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 sm:col-span-2">Kontaktdaten speichern</button>
      </form>
    </section>
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Zählerstand melden</h2>
      {meters.length ? <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={submitReading}>
        <label className="text-sm text-slate-700 sm:col-span-2">Zähler<select name="meterId" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">{meters.map((meter) => <option key={meter.id} value={meter.id}>{meter.plotLabel} · {meter.meterNumber} ({meter.type})</option>)}</select></label>
        <label className="text-sm text-slate-700">Ablesedatum<input name="readingDate" type="date" required max={new Date().toISOString().slice(0, 10)} defaultValue={new Date().toISOString().slice(0, 10)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
        <label className="text-sm text-slate-700">Zählerstand<input name="value" type="number" min="0" step="0.0001" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
        <label className="text-sm text-slate-700">Foto (optional, JPG/PNG/WebP bis 8 MB)<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block w-full text-sm" /></label>
        <label className="text-sm text-slate-700">Notiz (optional)<input name="note" maxLength={300} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
        <button disabled={busy} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 sm:col-span-2">Zählerstand übermitteln</button>
      </form> : <p className="mt-2 text-sm text-slate-500">Für deine aktiven Parzellen sind derzeit keine Zähler hinterlegt.</p>}
      {message && <p role="status" className="mt-3 text-sm text-emerald-800">{message}</p>}
    </section>
  </div>;
}
