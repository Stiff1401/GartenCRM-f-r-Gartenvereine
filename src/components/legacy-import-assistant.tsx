"use client";
import { useMemo, useState } from "react";
import { unzipSync } from "fflate";
import { importAdvancedBatchAction, importMembersBatchAction, importPlotsBatchAction } from "@/app/actions/import";

type ImportKind = "members" | "plots" | "leases" | "mandates" | "readings";
type Row = Record<string, string>;
const fields: Record<ImportKind, Array<{ key: string; label: string; required?: boolean; aliases: string[] }>> = {
  members: [
    { key: "memberNumber", label: "Mitgliedsnummer", aliases: ["mitgliedsnummer", "mitgliednr", "nummer"] }, { key: "firstName", label: "Vorname", required: true, aliases: ["vorname", "firstname"] }, { key: "lastName", label: "Nachname", required: true, aliases: ["nachname", "lastname", "name"] }, { key: "email", label: "E-Mail", aliases: ["email", "e-mail", "mail"] }, { key: "phone", label: "Telefon", aliases: ["telefon", "phone", "mobil"] }, { key: "street", label: "Straße", aliases: ["straße", "strasse", "anschrift"] }, { key: "postalCode", label: "PLZ", aliases: ["plz", "postleitzahl"] }, { key: "city", label: "Ort", aliases: ["ort", "stadt", "city"] }, { key: "memberType", label: "Mitgliedstyp", aliases: ["mitgliedstyp", "typ", "membertype"] },
  ],
  plots: [
    { key: "facilityName", label: "Anlage", aliases: ["anlage", "anlagenname", "facility"] }, { key: "plotNumber", label: "Parzellennummer", required: true, aliases: ["parzellennummer", "parzelle", "garten", "nummer"] }, { key: "areaSqm", label: "Fläche m²", required: true, aliases: ["fläche", "flaeche", "area", "areasqm", "qm"] }, { key: "extraAreaSqm", label: "Zusatzfläche m²", aliases: ["zusatzfläche", "zusatzflaeche", "extraareasqm"] }, { key: "status", label: "Status", aliases: ["status"] }, { key: "hasElectricity", label: "Strom", aliases: ["strom", "hasElectricity"] }, { key: "hasSeasonalWater", label: "Saisonwasser", aliases: ["wasser", "saisonwasser", "hasSeasonalWater"] },
  ],
  leases: [
    { key: "contractNumber", label: "Vertragsnummer", required: true, aliases: ["vertragsnummer", "vertragsnr", "contractnumber"] }, { key: "memberNumber", label: "Mitgliedsnummer", required: true, aliases: ["mitgliedsnummer", "mitgliednr"] }, { key: "facilityName", label: "Anlage", aliases: ["anlage", "anlagenname", "facility"] }, { key: "plotNumber", label: "Parzellennummer", required: true, aliases: ["parzellennummer", "parzelle", "garten", "plotnumber"] }, { key: "startDate", label: "Vertragsbeginn", required: true, aliases: ["vertragsbeginn", "beginn", "startdatum", "startdate"] }, { key: "endDate", label: "Vertragsende", aliases: ["vertragsende", "ende", "enddatum", "enddate"] }, { key: "leaseType", label: "Vertragsart", aliases: ["vertragsart", "leasetype"] },
  ],
  mandates: [
    { key: "memberNumber", label: "Mitgliedsnummer", required: true, aliases: ["mitgliedsnummer", "mitgliednr"] }, { key: "mandateReference", label: "Mandatsreferenz", required: true, aliases: ["mandatsreferenz", "mandatsref", "mandatereference"] }, { key: "signedAt", label: "Unterschriftsdatum", required: true, aliases: ["unterschriftsdatum", "mandatsdatum", "signedat"] }, { key: "iban", label: "IBAN", required: true, aliases: ["iban"] }, { key: "bic", label: "BIC", aliases: ["bic"] },
  ],
  readings: [
    { key: "meterNumber", label: "Zählernummer", required: true, aliases: ["zählernummer", "zaehlernummer", "zählernr", "zaehlernr", "meternumber"] }, { key: "readingDate", label: "Ablesedatum", required: true, aliases: ["ablesedatum", "ablesetag", "readingdate"] }, { key: "value", label: "Zählerstand", required: true, aliases: ["zählerstand", "zaehlerstand", "stand", "value"] }, { key: "readingType", label: "Ablesungsart", aliases: ["ablesungsart", "readingtype"] },
  ],
};
function parseCsv(input: string): { headers: string[]; rows: Row[] } {
  const text = input.replace(/^\uFEFF/, ""); const first = text.split(/\r?\n/, 1)[0] ?? ""; const delimiter = first.includes(";") ? ";" : ",";
  const records: string[][] = []; let record: string[] = []; let cell = ""; let quoted = false;
  for (let i = 0; i < text.length; i++) { const char = text[i]; if (char === '"' && quoted && text[i + 1] === '"') { cell += '"'; i++; } else if (char === '"') quoted = !quoted; else if (char === delimiter && !quoted) { record.push(cell); cell = ""; } else if ((char === "\n" || char === "\r") && !quoted) { if (char === "\r" && text[i + 1] === "\n") i++; record.push(cell); if (record.some(value => value.trim())) records.push(record); record = []; cell = ""; } else cell += char; }
  record.push(cell); if (record.some(value => value.trim())) records.push(record);
  if (records.length < 2) throw new Error("Die CSV-Datei enthält keine Datenzeilen.");
  const headers = records[0].map((value, i) => value.trim() || `Spalte ${i + 1}`);
  return { headers, rows: records.slice(1).map(values => Object.fromEntries(headers.map((header, i) => [header, (values[i] ?? "").trim()]))) };
}
function parseXlsx(bytes: Uint8Array): { headers: string[]; rows: Row[] } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); let eocd = -1;
  for (let i = Math.max(0, bytes.length - 65557); i <= bytes.length - 22; i++) if (view.getUint32(i, true) === 0x06054b50) eocd = i;
  if (eocd < 0) throw new Error("Die XLSX-Datei ist kein gültiges ZIP-Arbeitsblatt.");
  const entries = view.getUint16(eocd + 10, true); let offset = view.getUint32(eocd + 16, true); let expanded = 0;
  if (entries === 0xffff || offset === 0xffffffff) throw new Error("ZIP64-Arbeitsmappen werden nicht unterstützt.");
  for (let i = 0; i < entries; i++) { if (view.getUint32(offset, true) !== 0x02014b50) throw new Error("Die XLSX-Dateistruktur ist ungültig."); expanded += view.getUint32(offset + 24, true); const name = view.getUint16(offset + 28, true); const extra = view.getUint16(offset + 30, true); const comment = view.getUint16(offset + 32, true); offset += 46 + name + extra + comment; if (expanded > 30 * 1024 * 1024) throw new Error("Die entpackte Arbeitsmappe überschreitet 30 MB."); }
  const files = unzipSync(bytes); const decode = (path: string) => files[path] ? new TextDecoder().decode(files[path]) : "";
  const parser = new DOMParser(); const parseXml = (xml: string) => { const document = parser.parseFromString(xml, "application/xml"); if (document.getElementsByTagName("parsererror").length) throw new Error("XLSX enthält fehlerhaftes XML."); return document; };
  const workbook = parseXml(decode("xl/workbook.xml")); const firstSheet = workbook.getElementsByTagNameNS("*", "sheet")[0]; if (!firstSheet) throw new Error("Die Arbeitsmappe enthält kein Tabellenblatt.");
  const relationshipId = Array.from(firstSheet.attributes).find(attribute => attribute.localName === "id")?.value; const relations = parseXml(decode("xl/_rels/workbook.xml.rels"));
  const relationship = Array.from(relations.getElementsByTagNameNS("*", "Relationship")).find(item => item.getAttribute("Id") === relationshipId); const target = relationship?.getAttribute("Target");
  if (!target || target.includes("..")) throw new Error("Das erste Tabellenblatt konnte nicht gefunden werden.");
  const sheetPath = target.startsWith("/") ? target.slice(1) : `xl/${target}`; const sheet = parseXml(decode(sheetPath));
  const sharedXml = decode("xl/sharedStrings.xml"); const shared = sharedXml ? Array.from(parseXml(sharedXml).getElementsByTagNameNS("*", "si")).map(item => Array.from(item.getElementsByTagNameNS("*", "t")).map(text => text.textContent ?? "").join("")) : [];
  const rowValues: string[][] = []; const columnIndex = (reference: string) => { const letters = reference.match(/^[A-Z]+/i)?.[0]?.toUpperCase() ?? "A"; let value = 0; for (const letter of letters) value = value * 26 + letter.charCodeAt(0) - 64; return value - 1; };
  for (const xmlRow of Array.from(sheet.getElementsByTagNameNS("*", "row"))) { const values: string[] = []; for (const cell of Array.from(xmlRow.getElementsByTagNameNS("*", "c"))) { const index = columnIndex(cell.getAttribute("r") ?? "A"); const type = cell.getAttribute("t"); const value = cell.getElementsByTagNameNS("*", "v")[0]?.textContent ?? ""; let result = value; if (type === "s") result = shared[Number(value)] ?? ""; else if (type === "inlineStr") result = Array.from(cell.getElementsByTagNameNS("*", "t")).map(text => text.textContent ?? "").join(""); else if (type === "b") result = value === "1" ? "ja" : "nein"; values[index] = result; } rowValues.push(values); }
  const nonEmpty = rowValues.filter(row => row.some(value => value?.trim())); if (nonEmpty.length < 2) throw new Error("Das erste Tabellenblatt enthält keine Datenzeilen.");
  const headers = nonEmpty[0].map((value, i) => value?.trim() || `Spalte ${i + 1}`);
  return { headers, rows: nonEmpty.slice(1).map(values => Object.fromEntries(headers.map((header, i) => [header, values[i]?.trim() ?? ""]))) };
}
function excelDate(value: string) { const serial = Number(value); if (!value || !Number.isFinite(serial) || serial < 1 || serial > 100000) return value; const date = new Date(Date.UTC(1899, 11, 30) + Math.trunc(serial) * 86400000); return date.toISOString().slice(0, 10); }
const normalize = (value: string) => value.toLocaleLowerCase("de-DE").replace(/[\s_-]/g, "");

export function LegacyImportAssistant({ kind }: { kind: ImportKind }) {
  const [headers, setHeaders] = useState<string[]>([]); const [sourceRows, setSourceRows] = useState<Row[]>([]); const [mapping, setMapping] = useState<Record<string, string>>({}); const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false); const [isXlsx, setIsXlsx] = useState(false);
  const config = fields[kind];
  const mappedRows = useMemo(() => sourceRows.map(row => Object.fromEntries(config.map(field => { const value = mapping[field.key] ? row[mapping[field.key]] ?? "" : ""; return [field.key, isXlsx && ["startDate", "endDate", "signedAt", "readingDate"].includes(field.key) ? excelDate(value) : value]; }))), [config, isXlsx, mapping, sourceRows]);
  async function load(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return; setMessage("");
    try { if (file.size > 5 * 1024 * 1024) throw new Error("Die Datei darf höchstens 5 MB groß sein."); const xlsx = file.name.toLowerCase().endsWith(".xlsx"); const parsed = file.name.toLowerCase().endsWith(".csv") ? parseCsv(await file.text()) : xlsx ? parseXlsx(new Uint8Array(await file.arrayBuffer())) : (() => { throw new Error("Bitte eine CSV- oder XLSX-Datei auswählen."); })(); if (parsed.rows.length > 5000) throw new Error("Der Import ist auf 5.000 Zeilen begrenzt."); setIsXlsx(xlsx); setHeaders(parsed.headers); setSourceRows(parsed.rows); const auto: Record<string, string> = {}; for (const field of config) { const match = parsed.headers.find(header => field.aliases.some(alias => normalize(header) === normalize(alias))); if (match) auto[field.key] = match; } setMapping(auto); }
    catch (error) { setIsXlsx(false); setHeaders([]); setSourceRows([]); setMessage(error instanceof Error ? error.message : "Datei konnte nicht gelesen werden."); }
  }
  async function run() {
    const requiredMissing = config.filter(field => field.required && !mapping[field.key]); if (requiredMissing.length) { setMessage(`Pflichtspalten zuordnen: ${requiredMissing.map(field => field.label).join(", ")}.`); return; }
    setBusy(true); setMessage("");
    try { const result = kind === "members" ? await importMembersBatchAction(mappedRows) : kind === "plots" ? await importPlotsBatchAction(mappedRows) : await importAdvancedBatchAction(kind, mappedRows); setMessage(`${result.importedCount} importiert, ${result.skippedCount} übersprungen.${result.errors.length ? ` ${result.errors.slice(0, 3).join(" · ")}` : ""}`); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Import fehlgeschlagen."); }
    finally { setBusy(false); }
  }
  return <section className="space-y-3 rounded-xl border bg-white p-5"><div><h2 className="font-semibold">Altdaten als CSV oder XLSX importieren</h2><p className="mt-1 text-xs text-slate-500">Datei bis 5 MB / 5.000 Zeilen. Das erste Tabellenblatt wird verwendet. Spalten prüfen und zuordnen, Vorschau kontrollieren und dann importieren.</p></div><input type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={load} className="block max-w-full text-sm"/>
    {headers.length > 0 && <><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{config.map(field => <label key={field.key} className="text-xs">{field.label}{field.required ? " *" : ""}<select value={mapping[field.key] ?? ""} onChange={event => setMapping(current => ({ ...current, [field.key]: event.target.value }))} className="mt-1 block w-full rounded border px-2 py-1.5"><option value="">Nicht importieren</option>{headers.map(header => <option key={header} value={header}>{header}</option>)}</select></label>)}</div><p className="text-xs text-slate-600">Vorschau: {sourceRows.length} Datenzeilen</p><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr>{config.filter(field => mapping[field.key]).map(field => <th key={field.key} className="border-b px-2 py-1">{field.label}</th>)}</tr></thead><tbody>{mappedRows.slice(0, 5).map((row, i) => <tr key={i}>{config.filter(field => mapping[field.key]).map(field => <td key={field.key} className="border-b px-2 py-1">{row[field.key] || "—"}</td>)}</tr>)}</tbody></table></div><button type="button" disabled={busy} onClick={run} className="rounded bg-emerald-700 px-3 py-2 text-sm font-semibold text-white">{busy ? "Importiere…" : `${sourceRows.length} Zeilen importieren`}</button></>}
    {message && <p role="status" className="text-sm text-slate-600">{message}</p>}
  </section>;
}
