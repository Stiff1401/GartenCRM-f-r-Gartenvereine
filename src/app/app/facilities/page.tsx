export const instant = false;
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { facilities, plots, pricingZones } from "@/db/schema";
import { createFacilityFormAction, createPricingZoneFormAction } from "@/app/actions/facilities";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";

export default async function FacilitiesPage() {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "facilities:read")) return <p>Kein Zugriff auf Anlagen.</p>;
  const tenantId = auth.activeTenant.id;
  const rows = await db.select().from(facilities).where(eq(facilities.tenantId, tenantId));
  const allPlots = await db.select().from(plots).where(eq(plots.tenantId, tenantId));
  const zones = await db.select().from(pricingZones).where(eq(pricingZones.tenantId, tenantId));
  const writable = canAccessPermission(auth, "facilities:write");
  return <div className="mx-auto max-w-6xl space-y-6">
    <header><h1 className="text-2xl font-bold text-slate-900">Anlagen & Pachtzonen</h1><p className="mt-1 text-sm text-slate-600">Mehrere Anlagen mit eigenen Parzellen, Lageplan und Pachtzonen verwalten.</p></header>
    {writable && <section className="grid gap-5 lg:grid-cols-2">
      <form action={createFacilityFormAction} className="space-y-3 rounded-xl border bg-white p-5"><h2 className="font-semibold">Anlage hinzufügen</h2><input name="name" required minLength={2} placeholder="Name der Anlage" className="w-full rounded-lg border px-3 py-2 text-sm"/><input name="address" placeholder="Adresse" className="w-full rounded-lg border px-3 py-2 text-sm"/><textarea name="description" placeholder="Beschreibung" className="w-full rounded-lg border px-3 py-2 text-sm"/><button className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">Anlage speichern</button></form>
      <form action={createPricingZoneFormAction} className="space-y-3 rounded-xl border bg-white p-5"><h2 className="font-semibold">Pachtzone hinzufügen</h2><select name="facilityId" required className="w-full rounded-lg border px-3 py-2 text-sm"><option value="">Anlage wählen</option>{rows.map((f)=><option key={f.id} value={f.id}>{f.name}</option>)}</select><input name="name" required placeholder="Zonenname" className="w-full rounded-lg border px-3 py-2 text-sm"/><label className="block text-sm">Pacht €/m²/Jahr<input name="rentPerSqmEur" type="number" min="0" step="0.0001" required className="mt-1 w-full rounded-lg border px-3 py-2"/></label><label className="block text-sm">Gültig ab<input name="validFrom" type="date" defaultValue="2026-01-01" required className="mt-1 w-full rounded-lg border px-3 py-2"/></label><button className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">Zone speichern</button></form>
    </section>}
    <section className="grid gap-4 md:grid-cols-2">{rows.map((facility)=>{const fPlots=allPlots.filter(p=>p.facilityId===facility.id); const fZones=zones.filter(z=>z.facilityId===facility.id); return <article key={facility.id} className="rounded-xl border bg-white p-5"><div className="flex justify-between gap-3"><div><h2 className="font-semibold text-slate-900">{facility.name}</h2><p className="text-sm text-slate-500">{facility.address || "Keine Adresse hinterlegt"}</p></div><span className="h-fit rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">{fPlots.length} Parzellen</span></div>{facility.description && <p className="mt-3 text-sm text-slate-600">{facility.description}</p>}<h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Pachtzonen</h3>{fZones.length ? <ul className="mt-2 space-y-1">{fZones.map(z=><li key={z.id} className="flex justify-between text-sm"><span>{z.name}</span><span>{Number(z.rentPerSqmEur).toFixed(4)} €/m² ab {z.validFrom}</span></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">Noch keine Zonen.</p>}<h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Lageplan</h3><div className="relative mt-2 aspect-[16/7] overflow-hidden rounded-lg border bg-emerald-50">{fPlots.map(p=>{const g=p.mapGeometry; if(!g)return null;return <div key={p.id} title={`Parzelle ${p.plotNumber}`} className="absolute flex items-center justify-center rounded border border-emerald-700 bg-white/90 text-[10px] font-semibold text-emerald-900" style={{left:`${g.x}%`,top:`${g.y}%`,width:`${g.w}%`,height:`${g.h}%`}}>{p.plotNumber}</div>})}{!fPlots.length&&<p className="p-4 text-sm text-slate-500">Noch keine Parzellen in dieser Anlage.</p>}</div></article>})}</section>
  </div>;
}
