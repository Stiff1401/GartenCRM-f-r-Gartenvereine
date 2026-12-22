import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

type Party = { name: string; street?: string | null; postalCode?: string | null; city?: string | null };
type Line = { description: string; amountCents: number };

const euro = (cents: number) => (cents / 100).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const clean = (value: string) => value.replace(/[^\x20-\x7e\xa0-\xff]/g, "?");

function wrapped(value: string, limit = 76): string[] {
  const words = clean(value).split(/\s+/); const lines: string[] = []; let line = "";
  for (const word of words) { const next = line ? `${line} ${word}` : word; if (next.length > limit && line) { lines.push(line); line = word; } else line = next; }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

async function baseDocument(title: string, number: string, issued: string, issuer: Party, recipient: Party, lines: Line[], totalLabel: string, totalCents: number, extra?: string) {
  const doc = await PDFDocument.create(); let page = doc.addPage([595.28, 841.89]);
  const regular = await doc.embedFont(StandardFonts.Helvetica); const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.08, 0.12, 0.1); const muted = rgb(0.35, 0.4, 0.37); let y = 785;
  const draw = (text: string, x = 56, size = 10, font = regular, color = ink) => page.drawText(clean(text), { x, y, size, font, color });
  draw(issuer.name, 56, 12, bold); y -= 18;
  for (const line of [issuer.street, [issuer.postalCode, issuer.city].filter(Boolean).join(" ")]) if (line) { draw(line); y -= 14; }
  y -= 18; page.drawLine({ start: { x: 56, y }, end: { x: 539, y }, thickness: 1, color: rgb(0.8, 0.83, 0.81) }); y -= 36;
  for (const line of [recipient.name, recipient.street, [recipient.postalCode, recipient.city].filter(Boolean).join(" ")]) if (line) { draw(line); y -= 14; }
  y -= 28; draw(title, 56, 20, bold); y -= 26; draw(`Belegnummer: ${number}`, 56, 10, bold); draw(`Datum: ${issued}`, 420, 10, regular); y -= 26;
  if (extra) { for (const line of wrapped(extra)) { draw(line, 56, 10, regular, muted); y -= 14; } y -= 6; }
  page.drawLine({ start: { x: 56, y }, end: { x: 539, y }, thickness: 0.7, color: rgb(0.78, 0.81, 0.79) }); y -= 22;
  draw("Position", 56, 9, bold); draw("Betrag (EUR)", 450, 9, bold); y -= 14;
  for (const item of lines) {
    const textLines = wrapped(item.description, 65);
    for (const text of textLines) { draw(text, 56, 10); y -= 14; }
    draw(euro(item.amountCents), 460, 10); y -= 12;
    if (y < 110) { page = doc.addPage([595.28, 841.89]); y = 785; page.drawText("Fortsetzung", { x: 56, y, size: 10, font: regular, color: muted }); }
  }
  y -= 5; page.drawLine({ start: { x: 56, y }, end: { x: 539, y }, thickness: 0.7, color: rgb(0.78, 0.81, 0.79) }); y -= 24;
  draw(totalLabel, 350, 12, bold); draw(`${euro(totalCents)} EUR`, 450, 12, bold); y -= 42;
  if (issuer.street || issuer.city) { page.drawLine({ start: { x: 56, y }, end: { x: 539, y }, thickness: 0.5, color: rgb(0.8, 0.83, 0.81) }); y -= 16; draw([issuer.street, [issuer.postalCode, issuer.city].filter(Boolean).join(" "), issuer.name].filter(Boolean).join(" · "), 56, 8, regular, muted); }
  return new Uint8Array(await doc.save());
}

export function createInvoicePdf(input: { number: string; issueDate: string; dueDate: string; issuer: Party; recipient: Party; lines: Line[]; totalCents: number }) {
  return baseDocument("Rechnung", input.number, input.issueDate, input.issuer, input.recipient, input.lines, "Rechnungsbetrag", input.totalCents, `Zahlbar bis ${input.dueDate}.`);
}

export function createCreditNotePdf(input: { number: string; issueDate: string; sourceInvoice: string; reason: string; issuer: Party; recipient: Party; amountCents: number }) {
  return baseDocument("Gutschrift", input.number, input.issueDate, input.issuer, input.recipient, [{ description: `Gutschrift zu Rechnung ${input.sourceInvoice}: ${input.reason}`, amountCents: input.amountCents }], "Gutschriftbetrag", input.amountCents);
}

const ones = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf", "dreizehn", "vierzehn", "fünfzehn", "sechzehn", "siebzehn", "achtzehn", "neunzehn"];
function underThousand(n: number): string {
  if (n < 20) return ones[n];
  if (n < 100) { const tens = ["", "", "zwanzig", "dreißig", "vierzig", "fünfzig", "sechzig", "siebzig", "achtzig", "neunzig"][Math.floor(n / 10)]; const one = n % 10; return one ? `${one === 1 ? "ein" : ones[one]}und${tens}` : tens; }
  const hundred = Math.floor(n / 100); const rest = n % 100; return `${hundred === 1 ? "ein" : ones[hundred]}hundert${rest ? underThousand(rest) : ""}`;
}
function numberWords(n: number): string {
  if (n < 1000) return underThousand(n);
  if (n < 1000000) { const thousands = Math.floor(n / 1000); const rest = n % 1000; return `${thousands === 1 ? "eintausend" : `${underThousand(thousands)}tausend`}${rest ? underThousand(rest) : ""}`; }
  const millions = Math.floor(n / 1000000); const rest = n % 1000000; return `${millions === 1 ? "eine Million" : `${numberWords(millions)} Millionen`}${rest ? ` ${numberWords(rest)}` : ""}`;
}
function amountInWords(cents: number) { const euros = Math.floor(cents / 100); const fractional = cents % 100; const euroWords = euros === 1 ? "ein" : numberWords(euros); const centWords = fractional === 1 ? "ein" : numberWords(fractional); return `${euroWords} Euro${fractional ? ` und ${centWords} Cent` : ""}`; }

export async function createDonationCertificatePdf(input: { number: string; issueDate: string; receivedAt: string; donor: Party; issuer: Party; authority: string; taxNumber: string; exemptionDate: string; exemptPurpose: string; donationPurpose: string; amountCents: number; donationType: "money" | "in_kind" | "expense_waiver"; valuationBasis?: string | null }) {
  const doc = await PDFDocument.create(); const page = doc.addPage([595.28, 841.89]); const regular = await doc.embedFont(StandardFonts.Helvetica); const bold = await doc.embedFont(StandardFonts.HelveticaBold); let y = 790;
  const text = (value: string, options: { size?: number; font?: typeof regular; x?: number; max?: number } = {}) => { const lines = wrapped(value, options.max ?? 88); for (const line of lines) { page.drawText(line, { x: options.x ?? 56, y, size: options.size ?? 9, font: options.font ?? regular, color: rgb(0.08, 0.1, 0.09) }); y -= (options.size ?? 9) + 4; } };
  const typeName = input.donationType === "in_kind" ? "Sachzuwendungen" : "Geldzuwendungen";
  text(input.issuer.name, { size: 12, font: bold }); if (input.issuer.street) text(input.issuer.street); const location = [input.issuer.postalCode, input.issuer.city].filter(Boolean).join(" "); if (location) text(location); y -= 14;
  text(`Bestätigung über ${typeName}`, { size: 16, font: bold }); y -= 4; text("im Sinne des § 10b des Einkommensteuergesetzes an eine steuerbegünstigte Einrichtung", { size: 9 }); text(`Belegnummer: ${input.number}`, { size: 9, font: bold }); y -= 8;
  text("Name und Anschrift des Zuwendenden", { size: 9, font: bold }); text(input.donor.name); if (input.donor.street) text(input.donor.street); const donorLocation = [input.donor.postalCode, input.donor.city].filter(Boolean).join(" "); if (donorLocation) text(donorLocation); y -= 7;
  text(`Betrag in Ziffern: ${(input.amountCents / 100).toLocaleString("de-DE", { minimumFractionDigits: 2 })} EUR`); text(`Betrag in Buchstaben: ${amountInWords(input.amountCents)}`); text(`Tag der Zuwendung: ${input.receivedAt}`); y -= 7;
  text(input.donationType === "expense_waiver" ? "Es handelt sich um den Verzicht auf Erstattung von Aufwendungen: Ja" : "Es handelt sich um den Verzicht auf Erstattung von Aufwendungen: Nein");
  if (input.donationType === "in_kind") { text("Genaue Bezeichnung der Sachzuwendung, Alter und Zustand:", { font: bold }); text(input.donationPurpose); text("Wertermittlung / Bewertungsgrundlage:", { font: bold }); text(input.valuationBasis ?? ""); y -= 5; }
  text(`Wir sind wegen Förderung ${input.exemptPurpose} nach dem letzten uns zugegangenen Freistellungsbescheid des Finanzamtes ${input.authority}, Steuernummer ${input.taxNumber}, vom ${input.exemptionDate} nach § 5 Abs. 1 Nr. 9 KStG von der Körperschaftsteuer und nach § 3 Nr. 6 GewStG von der Gewerbesteuer befreit.`);
  if (input.donationType === "money") text("Es wird bestätigt, dass es sich nicht um Mitgliedsbeiträge, sonstige Mitgliedsumlagen oder Aufnahmegebühren handelt.");
  y -= 5; text(`Es wird bestätigt, dass die Zuwendung nur zur Förderung ${input.donationPurpose} verwendet wird.`);
  y -= 14; text(`${input.issuer.city ?? ""}, ${input.issueDate}`); y -= 35; page.drawLine({ start: { x: 56, y }, end: { x: 539, y }, thickness: 0.8, color: rgb(0.2, 0.2, 0.2) }); y -= 13; text("Ort, Datum und eigenhändige Unterschrift des Zuwendungsempfängers", { size: 8 });
  y -= 15; text("Wer vorsätzlich oder grob fahrlässig eine unrichtige Zuwendungsbestätigung erstellt oder veranlasst, dass Zuwendungen nicht zu den in der Zuwendungsbestätigung angegebenen steuerbegünstigten Zwecken verwendet werden, haftet für die entgangene Steuer (§ 10b Abs. 4 EStG, § 9 Abs. 3 KStG, § 9 Nr. 5 GewStG).", { size: 7, max: 120 });
  y -= 6; text("Diese Bestätigung wird nicht als Nachweis für die steuerliche Berücksichtigung der Zuwendung anerkannt, wenn das Datum des Freistellungsbescheids länger als 5 Jahre seit Ausstellung dieser Bestätigung zurückliegt (§ 63 Abs. 5 AO).", { size: 7, max: 120 });
  text("Amtliches Muster: BMF, Anhang 37 I, Anlage 3 (Geldzuwendungen) bzw. Anlage 4 (Sachzuwendungen).", { size: 7, max: 120 });
  return new Uint8Array(await doc.save());
}
