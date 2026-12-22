export const instant = false;
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import {
  creditNotes,
  documents,
  donationReceipts,
  invoices,
  leaseParties,
  leases,
  meterReadings,
  meters,
  plots,
} from "@/db/schema";
import { getCurrentAuth } from "@/lib/auth";
import { getCurrentPortalMember } from "@/lib/member-portal";
import { MemberPortalForms } from "@/components/member-portal";

const euro = (cents: number) =>
  (cents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });

const invoiceLabels: Record<string, string> = {
  draft: "Entwurf",
  issued: "Offen",
  partially_paid: "Teilweise bezahlt",
  paid: "Bezahlt",
  cancelled: "Storniert",
};

const donationTypeLabels: Record<string, string> = {
  money: "Geldspende",
  in_kind: "Sachspende",
  expense_waiver: "Aufwandsverzicht",
};

const meterTypeLabels: Record<string, string> = {
  water: "Wasser",
  electricity: "Strom",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="text-sm text-slate-500">{text}</p>;
}

export default async function PortalPage() {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant) return <p>Kein Zugriff auf den Vereinsbereich.</p>;

  const member = await getCurrentPortalMember(auth);
  if (!member) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        Dein Zugang ist noch keinem Mitglied zugeordnet. Bitte wende dich an den Vorstand deines Vereins.
      </div>
    );
  }

  const tenantId = auth.activeTenant.id;

  // Verträge des Mitglieds (über Vertragspartner-Zuordnung)
  const parties = await db
    .select({ leaseId: leaseParties.leaseId })
    .from(leaseParties)
    .where(and(eq(leaseParties.tenantId, tenantId), eq(leaseParties.memberId, member.id)));
  const leaseIds = [...new Set(parties.map((row) => row.leaseId))];
  const myLeases = leaseIds.length
    ? await db
        .select()
        .from(leases)
        .where(and(eq(leases.tenantId, tenantId), inArray(leases.id, leaseIds)))
        .orderBy(desc(leases.startDate))
    : [];

  // Nur aktive Verträge geben Zugriff auf Parzellen, Zähler und parzellenbezogene Dokumente
  const plotIds = [...new Set(myLeases.filter((lease) => lease.status === "active").map((lease) => lease.plotId))];
  const myPlots = plotIds.length
    ? await db.select().from(plots).where(and(eq(plots.tenantId, tenantId), inArray(plots.id, plotIds)))
    : [];
  const plotLabel = (plotId: string) => myPlots.find((plot) => plot.id === plotId)?.plotNumber ?? "Parzelle";

  // Zähler der eigenen Parzellen und die jeweils letzte Ablesung
  const myMeters = plotIds.length
    ? await db
        .select()
        .from(meters)
        .where(and(eq(meters.tenantId, tenantId), eq(meters.status, "active"), inArray(meters.plotId, plotIds)))
    : [];
  const meterIds = myMeters.map((meter) => meter.id);
  const readings = meterIds.length
    ? await db
        .select()
        .from(meterReadings)
        .where(and(eq(meterReadings.tenantId, tenantId), inArray(meterReadings.meterId, meterIds)))
        .orderBy(desc(meterReadings.readingDate), desc(meterReadings.createdAt))
    : [];
  const meterOptions = myMeters
    .filter((meter) => meter.plotId)
    .map((meter) => ({
      id: meter.id,
      meterNumber: meter.meterNumber,
      type: meterTypeLabels[meter.type] ?? meter.type,
      unit: meter.unit,
      plotLabel: plotLabel(meter.plotId as string),
      latestValue: readings.find((reading) => reading.meterId === meter.id)?.value ?? null,
    }));
  const recentReadings = readings.slice(0, 10);
  const meterNumberOf = (meterId: string) => myMeters.find((meter) => meter.id === meterId)?.meterNumber ?? "";

  // Rechnungen und Gutschriften (Entwürfe sind für Mitglieder nicht sichtbar)
  const memberInvoices = (
    await db
      .select()
      .from(invoices)
      .where(and(eq(invoices.tenantId, tenantId), eq(invoices.memberId, member.id)))
      .orderBy(desc(invoices.issueDate))
  ).filter((invoice) => invoice.status !== "draft");
  const invoiceIds = memberInvoices.map((invoice) => invoice.id);
  const credits = invoiceIds.length
    ? await db
        .select()
        .from(creditNotes)
        .where(and(eq(creditNotes.tenantId, tenantId), inArray(creditNotes.invoiceId, invoiceIds)))
        .orderBy(desc(creditNotes.issueDate))
    : [];

  // Spendenbelege (nur ausgestellte)
  const donations = await db
    .select()
    .from(donationReceipts)
    .where(
      and(
        eq(donationReceipts.tenantId, tenantId),
        eq(donationReceipts.memberId, member.id),
        eq(donationReceipts.status, "issued")
      )
    )
    .orderBy(desc(donationReceipts.receivedAt));

  // Dokumente: geteilt, eigene oder zu einer aktiven Parzelle gehörende
  const documentConditions = [eq(documents.visibility, "shared"), eq(documents.memberId, member.id)];
  if (plotIds.length) documentConditions.push(inArray(documents.plotId, plotIds));
  const memberDocuments = await db
    .select()
    .from(documents)
    .where(and(eq(documents.tenantId, tenantId), or(...documentConditions)))
    .orderBy(desc(documents.createdAt));

  const profile = {
    street: member.street ?? "",
    postalCode: member.postalCode ?? "",
    city: member.city ?? "",
    phone: member.phone ?? "",
    preferredDispatch: member.preferredDispatch === "post" ? ("post" as const) : ("email" as const),
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Mein Vereinsbereich</h1>
        <p className="mt-1 text-sm text-slate-600">
          Hallo {member.firstName}, hier siehst du deine Verträge, Rechnungen, Dokumente und kannst Zählerstände melden.
        </p>
      </header>

      <Section title="Meine Verträge">
        {myLeases.length ? (
          <ul className="divide-y text-sm">
            {myLeases.map((lease) => (
              <li key={lease.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span className="font-medium text-slate-800">
                  {plotLabel(lease.plotId)} · Vertrag {lease.contractNumber}
                </span>
                <span className="text-slate-600">
                  {lease.status === "active" ? "Aktiv" : lease.status === "terminated" ? "Gekündigt" : "Beendet"} · ab{" "}
                  {lease.startDate}
                  {lease.endDate ? ` bis ${lease.endDate}` : ""}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty text="Dir sind derzeit keine Pachtverträge zugeordnet." />
        )}
      </Section>

      <Section title="Rechnungen und Gutschriften">
        {memberInvoices.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Rechnung</th>
                  <th className="py-2 pr-3">Datum / Fällig</th>
                  <th className="py-2 pr-3 text-right">Betrag</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Dokumente</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {memberInvoices.map((invoice) => {
                  const invoiceCredits = credits.filter((credit) => credit.invoiceId === invoice.id);
                  return (
                    <tr key={invoice.id} className="align-top">
                      <td className="py-2 pr-3 font-medium text-slate-800">{invoice.invoiceNumber}</td>
                      <td className="py-2 pr-3 text-slate-600">
                        {invoice.issueDate}
                        {invoice.dueDate && <div className="text-xs">fällig {invoice.dueDate}</div>}
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {euro(invoice.totalAmountCents)}
                        {invoiceCredits.length > 0 && (
                          <div className="text-xs text-slate-500">
                            Gutschrift {euro(invoiceCredits.reduce((sum, credit) => sum + credit.amountCents, 0))}
                          </div>
                        )}
                      </td>
                      <td className="py-2 pr-3">{invoiceLabels[invoice.status] ?? invoice.status}</td>
                      <td className="py-2 space-x-2">
                        {invoice.originalPdfObjectKey && (
                          <a
                            className="text-emerald-700 underline"
                            href={`/api/portal/documents?type=invoice&id=${invoice.id}`}
                          >
                            Rechnung (PDF)
                          </a>
                        )}
                        {invoiceCredits.map((credit) => (
                          <a
                            key={credit.id}
                            className="block text-emerald-700 underline"
                            href={`/api/portal/documents?type=credit-note&id=${credit.id}`}
                          >
                            Gutschrift {credit.creditNoteNumber} (PDF)
                          </a>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text="Es liegen noch keine Rechnungen vor." />
        )}
      </Section>

      <Section title="Spendenbelege">
        {donations.length ? (
          <ul className="divide-y text-sm">
            {donations.map((receipt) => (
              <li key={receipt.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  SP-{receipt.receiptNumber} · {donationTypeLabels[receipt.donationType] ?? receipt.donationType} ·{" "}
                  {euro(receipt.amountCents)} · {receipt.receivedAt}
                </span>
                {receipt.pdfObjectKey && (
                  <a
                    className="text-emerald-700 underline"
                    href={`/api/portal/documents?type=donation&id=${receipt.id}`}
                  >
                    Beleg (PDF)
                  </a>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <Empty text="Es liegen keine ausgestellten Spendenbelege vor." />
        )}
      </Section>

      <Section title="Vereinsdokumente">
        {memberDocuments.length ? (
          <ul className="divide-y text-sm">
            {memberDocuments.map((doc) => (
              <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {doc.title}
                  <span className="ml-2 text-xs text-slate-500">
                    {doc.category} · {new Date(doc.createdAt).toLocaleDateString("de-DE")}
                  </span>
                </span>
                <a className="text-emerald-700 underline" href={`/api/portal/documents?type=document&id=${doc.id}`}>
                  Herunterladen
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <Empty text="Für dich sind derzeit keine Dokumente freigegeben." />
        )}
      </Section>

      <MemberPortalForms profile={profile} meters={meterOptions} />

      <Section title="Zuletzt gemeldete Zählerstände">
        {recentReadings.length ? (
          <ul className="divide-y text-sm">
            {recentReadings.map((reading) => (
              <li key={reading.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {reading.readingDate} · Zähler {meterNumberOf(reading.meterId)} · {Number(reading.value)}
                </span>
                {reading.photoUrl && (
                  <a className="text-emerald-700 underline" href={`/api/portal/readings?id=${reading.id}`}>
                    Foto ansehen
                  </a>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <Empty text="Noch keine Zählerstände erfasst." />
        )}
      </Section>
    </div>
  );
}
