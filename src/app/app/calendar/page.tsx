export const instant = false;
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { calendarEvents, facilities, members } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { CalendarManager } from "@/components/calendar-manager";

export default async function CalendarPage() {
  const auth = await getCurrentAuth(); if (!auth?.activeTenant || !canAccessPermission(auth, "calendar:manage")) return <main className="p-6">Keine Berechtigung für den Vereinskalender.</main>;
  const [people, gardens, events] = await Promise.all([db.select({ id: members.id, name: members.firstName, lastName: members.lastName, email: members.email }).from(members).where(eq(members.tenantId, auth.activeTenant.id)).orderBy(asc(members.lastName)), db.select({ id: facilities.id, name: facilities.name }).from(facilities).where(eq(facilities.tenantId, auth.activeTenant.id)), db.select().from(calendarEvents).where(eq(calendarEvents.tenantId, auth.activeTenant.id)).orderBy(asc(calendarEvents.startsAt))]);
  return <main className="mx-auto max-w-6xl space-y-5 p-6"><header className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-bold">Vereinskalender</h1><p className="mt-1 text-sm text-slate-600">Sitzungen, Versammlungen, Arbeitseinsätze und Ablesetermine mit Einladungslisten.</p></div><a className="rounded border px-3 py-2 text-sm text-emerald-800 underline" href="/api/calendar/export.ics">iCal exportieren</a></header><CalendarManager initialEvents={events.map(row => ({ ...row, startsAt: row.startsAt.toISOString(), endsAt: row.endsAt?.toISOString() ?? null }))} members={people.map(item => ({ id: item.id, name: `${item.name} ${item.lastName}`, email: item.email ?? "" }))} facilities={gardens}/></main>;
}
