import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { billingRunLines, billingRuns, members } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { WorkDutyBillingForm } from "@/components/work-duty-billing-form";

export async function WorkDutyBillingSection() {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "billing:read")) return null;
  const tenantId = auth.activeTenant.id;
  const [runs, lines, people] = await Promise.all([
    db.select().from(billingRuns).where(eq(billingRuns.tenantId, tenantId)).orderBy(desc(billingRuns.billingYear)),
    db.select().from(billingRunLines).where(eq(billingRunLines.tenantId, tenantId)),
    db.select().from(members).where(eq(members.tenantId, tenantId)),
  ]);
  const currentYear = new Date().getFullYear();
  const existing = runs.find((run) => run.billingYear === currentYear);
  const canWrite = canAccessPermission(auth, "billing:write");
  return <section className="rounded-xl border bg-white p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="font-semibold">Ersatzgeld in die Abrechnung übernehmen</h2><p className="mt-1 text-xs text-slate-500">Der Lauf wird als Entwurf angelegt. Beträge bleiben vor Rechnungsstellung prüfbar.</p></div>
      {canWrite && !existing && <WorkDutyBillingForm year={currentYear}/>}
    </div>
    {existing ? <div className="mt-4">
      <div className="mb-2 flex items-center justify-between text-sm"><span className="font-medium">Abrechnungslauf {existing.billingYear}</span><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">{existing.status === "draft" ? "Entwurf" : existing.status === "issued" ? "Ausgegeben" : "Storniert"}</span></div>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Mitglied</th><th className="px-3 py-2">Fehlstunden</th><th className="px-3 py-2">Satz</th><th className="px-3 py-2">Betrag</th></tr></thead><tbody className="divide-y">{lines.filter((line) => line.billingRunId === existing.id).map((line) => {const member = people.find((item) => item.id === line.memberId);return <tr key={line.id}><td className="px-3 py-2">{member ? `${member.firstName} ${member.lastName}` : "Mitglied nicht gefunden"}</td><td className="px-3 py-2">{Number(line.unpaidHours).toLocaleString("de-DE", { maximumFractionDigits: 2 })} Std.</td><td className="px-3 py-2">{(line.unitAmountCents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" })}/Std.</td><td className="px-3 py-2 font-semibold">{(line.amountCents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" })}</td></tr>;})}</tbody></table></div>
      <p className="mt-3 text-right text-sm font-bold">Summe: {(lines.filter((line) => line.billingRunId === existing.id).reduce((sum, line) => sum + line.amountCents, 0) / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" })}</p>
    </div> : <p className="mt-4 text-sm text-slate-500">Für {currentYear} wurde noch kein Ersatzgeldlauf angelegt.</p>}
  </section>;
}
