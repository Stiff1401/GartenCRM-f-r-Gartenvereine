export const instant = false;
import { Suspense } from "react";
import { desc, eq } from "drizzle-orm";
import { Shield } from "lucide-react";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";

async function AuditContent() {
  const auth = await getCurrentAuth();
  if (!auth || !auth.activeTenant) return null;

  if (!canAccessPermission(auth, "audit:read")) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        Keine Berechtigung für das GoBD Audit-Log.
      </div>
    );
  }

  const logs = await db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.tenantId, auth.activeTenant.id))
    .orderBy(desc(auditLogs.createdAt))
    .limit(100);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <Shield className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">GoBD Audit-Log</h1>
          <p className="text-sm text-slate-600">
            Unveränderliche Protokollierung sicherheits- und finanzrelevanter
            Änderungen in diesem Verein.
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Zeitpunkt</th>
                <th className="px-5 py-3">Akteur</th>
                <th className="px-5 py-3">Aktion</th>
                <th className="px-5 py-3">Objekt</th>
                <th className="px-5 py-3">Zusammenfassung</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-8 text-center text-sm text-slate-500"
                  >
                    Noch keine Einträge vorhanden.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap px-5 py-3 text-xs text-slate-500">
                      {log.createdAt.toLocaleString("de-DE")}
                    </td>
                    <td className="px-5 py-3 text-xs font-medium text-slate-700">
                      {log.actorEmail ?? "System"}
                    </td>
                    <td className="px-5 py-3">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">
                      {log.entityType}
                    </td>
                    <td className="px-5 py-3 text-slate-800">{log.summary}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function AuditPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Audit-Log wird geladen...
        </div>
      }
    >
      <AuditContent />
    </Suspense>
  );
}
