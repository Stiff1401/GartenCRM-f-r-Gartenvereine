import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { calendarEvents, members, tenantSettings } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";

const escape = (value: string) => value.replaceAll("\\", "\\\\").replaceAll(";", "\\;").replaceAll(",", "\\,").replaceAll("\r\n", "\\n").replaceAll("\n", "\\n");
const date = (value: Date) => value.toISOString().replaceAll("-", "").replaceAll(":", "").replace(/\.\d{3}Z$/, "Z");
export async function GET() {
  const auth = await getCurrentAuth(); if (!auth?.activeTenant || !canAccessPermission(auth, "calendar:manage")) return new Response("Nicht berechtigt", { status: 403 });
  const [events, people, settings] = await Promise.all([db.select().from(calendarEvents).where(eq(calendarEvents.tenantId, auth.activeTenant.id)).orderBy(asc(calendarEvents.startsAt)), db.select({ id: members.id, email: members.email, firstName: members.firstName, lastName: members.lastName }).from(members).where(eq(members.tenantId, auth.activeTenant.id)), db.select({ contactEmail: tenantSettings.contactEmail }).from(tenantSettings).where(eq(tenantSettings.tenantId, auth.activeTenant.id)).limit(1)]);
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//GartenCRM//Vereinskalender//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const event of events) {
    lines.push("BEGIN:VEVENT", `UID:${event.id}@garten-crm`, `DTSTAMP:${date(event.createdAt)}`, `DTSTART:${date(event.startsAt)}`, ...(event.endsAt ? [`DTEND:${date(event.endsAt)}`] : []), `SUMMARY:${escape(event.title)}`, ...(event.description ? [`DESCRIPTION:${escape(event.description)}`] : []), ...(event.location ? [`LOCATION:${escape(event.location)}`] : []));
    if (settings[0]?.contactEmail) lines.push(`ORGANIZER:mailto:${settings[0].contactEmail}`);
    for (const memberId of event.attendeeMemberIds) { const person = people.find(item => item.id === memberId); if (person?.email) lines.push(`ATTENDEE;CN=${escape(`${person.firstName} ${person.lastName}`)}:mailto:${person.email}`); }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return new Response(lines.join("\r\n"), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="vereinskalender.ics"', "Cache-Control": "private, no-store" } });
}
