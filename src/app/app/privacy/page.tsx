export const instant = false;
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { PrivacyTools } from "@/components/privacy-tools";

export default async function PrivacyPage() {
  const auth = await getCurrentAuth(); if (!auth?.activeTenant || !canAccessPermission(auth, "gdpr:manage")) return <main className="p-6">Keine Berechtigung für DSGVO-Werkzeuge.</main>;
  const people = await db.select({ id: members.id, number: members.memberNumber, firstName: members.firstName, lastName: members.lastName, type: members.memberType, leftAt: members.leftAt, anonymizedAt: members.anonymizedAt }).from(members).where(eq(members.tenantId, auth.activeTenant.id)).orderBy(asc(members.lastName));
  return <main className="mx-auto max-w-5xl space-y-5 p-6"><header><h1 className="text-2xl font-bold">DSGVO-Werkzeuge</h1><p className="mt-1 text-sm text-slate-600">Personenbezogene Daten eines Mitglieds exportieren oder nach Vertragsende anonymisieren. Die Funktion blockiert offene Verträge, Rechnungen und aktive SEPA-Mandate.</p></header><PrivacyTools members={people.map(person => ({ id: person.id, number: person.number ?? "", name: `${person.firstName} ${person.lastName}`.trim(), type: person.type, leftAt: person.leftAt, anonymized: Boolean(person.anonymizedAt) }))}/></main>;
}
