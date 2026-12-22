"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type MeterOption = { id: string; meterNumber: string; unit: string };
type QueuedReading = {
  id: string;
  tenantId: string;
  meterId: string;
  readingDate: string;
  value: string;
  readingType: string;
  note: string;
  photo: Blob | null;
  queuedAt: string;
};

class SyncResponseError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

function openQueue(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("garten-crm-meter-queue", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("readings", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function queueAll(): Promise<QueuedReading[]> {
  const database = await openQueue();
  return new Promise((resolve, reject) => {
    const request = database.transaction("readings", "readonly").objectStore("readings").getAll();
    request.onsuccess = () => resolve(request.result as QueuedReading[]);
    request.onerror = () => reject(request.error);
  });
}

async function saveQueued(reading: QueuedReading): Promise<void> {
  const database = await openQueue();
  return new Promise((resolve, reject) => {
    const request = database.transaction("readings", "readwrite").objectStore("readings").put(reading);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

async function removeQueued(id: string): Promise<void> {
  const database = await openQueue();
  return new Promise((resolve, reject) => {
    const request = database.transaction("readings", "readwrite").objectStore("readings").delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

function localDate(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function OfflineMeterReadings({ meters, initialDate, tenantId }: { meters: MeterOption[]; initialDate: string; tenantId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState<QueuedReading[]>([]);
  const [online, setOnline] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const syncing = useRef(false);

  const refreshQueue = useCallback(async () => {
    try { setPending((await queueAll()).filter((item) => item.tenantId === tenantId)); } catch { setMessage("Dieser Browser unterstützt den Offline-Speicher nicht."); }
  }, [tenantId]);

  const send = useCallback(async (item: QueuedReading) => {
    const body = new FormData();
    body.set("clientRequestId", item.id);
    body.set("meterId", item.meterId);
    body.set("readingDate", item.readingDate);
    body.set("value", item.value);
    body.set("readingType", item.readingType);
    body.set("note", item.note);
    if (item.photo) body.set("photo", item.photo, "meter-photo");
    const response = await fetch("/api/meter-readings", { method: "POST", body });
    const result = await response.json() as { error?: string };
    if (!response.ok) throw new SyncResponseError(result.error || "Synchronisierung fehlgeschlagen.", response.status);
    await removeQueued(item.id);
  }, []);

  const syncPending = useCallback(async () => {
    if (!navigator.onLine || syncing.current) return;
    syncing.current = true;
    setBusy(true);
    let completed = 0;
    try {
      const current = (await queueAll()).filter((item) => item.tenantId === tenantId);
      for (const item of current) {
        try { await send(item); completed += 1; }
        catch (error) {
          setMessage(error instanceof Error ? error.message : "Synchronisierung fehlgeschlagen.");
          break;
        }
      }
      if (completed) setMessage(`${completed} Ablesung${completed === 1 ? "" : "en"} synchronisiert.`);
      await refreshQueue();
      if (completed) router.refresh();
    } finally {
      syncing.current = false;
      setBusy(false);
    }
  }, [refreshQueue, router, send, tenantId]);

  useEffect(() => {
    const updateOnline = () => setOnline(navigator.onLine);
    queueMicrotask(() => {
      updateOnline();
      void queueAll().then((items) => {
        setPending(items.filter((item) => item.tenantId === tenantId));
        if (navigator.onLine) void syncPending();
      }).catch(() => setMessage("Dieser Browser unterstützt den Offline-Speicher nicht."));
    });
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    const onOnline = () => { updateOnline(); void syncPending(); };
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
      window.removeEventListener("online", onOnline);
    };
  }, [syncPending, tenantId]);

  async function submitReading(formData: FormData, form: HTMLFormElement) {
    const meterId = String(formData.get("meterId"));
    const selected = form.querySelector<HTMLInputElement>('input[name="photo"]')?.files?.[0] ?? null;
    if (selected && (selected.size > 8 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(selected.type))) {
      setMessage("Bitte ein JPG-, PNG- oder WebP-Foto bis höchstens 8 MB wählen.");
      return;
    }
    const item: QueuedReading = {
      id: crypto.randomUUID(),
      tenantId,
      meterId,
      readingDate: String(formData.get("readingDate")),
      value: String(formData.get("value")),
      readingType: String(formData.get("readingType")),
      note: String(formData.get("note") ?? ""),
      photo: selected,
      queuedAt: new Date().toISOString(),
    };
    try {
      if (navigator.onLine) {
        await send(item);
        setMessage("Ablesung synchronisiert.");
        router.refresh();
      } else {
        await saveQueued(item);
        setMessage("Offline gespeichert. Die Ablesung wird beim Wiederverbinden synchronisiert.");
      }
      form.reset();
      const dateInput = form.querySelector<HTMLInputElement>('input[name="readingDate"]');
      if (dateInput) dateInput.value = localDate();
      await refreshQueue();
    } catch (error) {
      if (error instanceof TypeError || (error instanceof SyncResponseError && error.status >= 500)) {
        try {
          await saveQueued(item);
          setMessage("Verbindung unterbrochen. Ablesung lokal gespeichert und zur Synchronisierung vorgemerkt.");
          await refreshQueue();
          form.reset();
        } catch {
          setMessage("Verbindung unterbrochen und lokales Speichern fehlgeschlagen. Bitte die Seite geöffnet lassen und erneut versuchen.");
        }
      } else {
        setMessage(error instanceof Error ? error.message : "Ablesung konnte nicht gespeichert werden.");
      }
    }
  }

  return <section className="space-y-3" aria-label="Mobile Zählerablesung">
    <div className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs ${online ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>
      <span>{online ? "Online" : "Offline"}{pending.length ? ` · ${pending.length} ausstehend` : " · Keine ausstehenden Ablesungen"}</span>
      {pending.length > 0 && <button type="button" disabled={!online || busy} onClick={() => void syncPending()} className="font-semibold underline disabled:opacity-50">{busy ? "Synchronisiere…" : "Jetzt synchronisieren"}</button>}
    </div>
    {message && <p role="status" className="text-xs text-slate-600">{message}</p>}
    {meters.map((meter) => <form key={meter.id} onSubmit={(event) => { event.preventDefault(); void submitReading(new FormData(event.currentTarget), event.currentTarget); }} className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 p-3">
      <input type="hidden" name="meterId" value={meter.id}/>
      <div className="col-span-2 text-sm font-semibold">{meter.meterNumber} <span className="font-normal text-slate-500">({meter.unit})</span></div>
      <input name="readingDate" aria-label={`Ablesedatum ${meter.meterNumber}`} type="date" defaultValue={initialDate} required className="min-w-0 rounded border px-2 py-2 text-sm"/>
      <input name="value" aria-label={`Zählerstand ${meter.meterNumber}`} type="number" min="0" step="0.0001" required placeholder={`Stand (${meter.unit})`} className="min-w-0 rounded border px-2 py-2 text-sm"/>
      <select name="readingType" aria-label="Ableseart" className="min-w-0 rounded border px-2 py-2 text-sm"><option value="annual">Jahresablesung</option><option value="interim">Zwischenablesung</option><option value="replacement_out">Ausbau</option><option value="replacement_in">Einbau</option><option value="estimated">Schätzung</option></select>
      <label className="flex min-w-0 items-center gap-2 rounded border px-2 py-1 text-xs text-slate-600"><span className="truncate">Zählerfoto</span><input name="photo" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="min-w-0 max-w-[130px] text-[10px]"/></label>
      <input name="note" placeholder="Notiz (optional)" className="col-span-2 rounded border px-2 py-2 text-sm"/>
      <button disabled={busy} className="col-span-2 rounded bg-emerald-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Ablesung speichern</button>
    </form>)}
  </section>;
}
