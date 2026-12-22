import { and, eq, gte, lt } from "drizzle-orm";
import { db } from "@/db";
import { accounts, financialAccounts, ledgerLines, ledgerTransactions } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";

const quote = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;
const dateValue = (date: string) => `${date.slice(8, 10)}${date.slice(5, 7)}`;

export async function GET(request: Request) {
  const auth = await getCurrentAuth();
  if (!auth?.activeTenant || !canAccessPermission(auth, "finance.ledger:read")) return new Response("Nicht berechtigt", { status: 403 });
  const params = new URL(request.url).searchParams;
  const year = Number(params.get("year"));
  const advisor = params.get("advisor") ?? "";
  const client = params.get("client") ?? "";
  if (!Number.isInteger(year) || year < 2000 || year > 2100 || !/^\d{1,7}$/.test(advisor) || !/^\d{1,5}$/.test(client)) return new Response("Jahr sowie DATEV-Berater- und Mandantennummer angeben.", { status: 400 });
  const tenantId = auth.activeTenant.id;
  const rows = await db.select({ tx: ledgerTransactions, line: ledgerLines, account: accounts, bank: financialAccounts }).from(ledgerTransactions)
    .innerJoin(ledgerLines, and(eq(ledgerLines.transactionId, ledgerTransactions.id), eq(ledgerLines.tenantId, tenantId)))
    .innerJoin(accounts, and(eq(accounts.id, ledgerLines.accountId), eq(accounts.tenantId, tenantId)))
    .innerJoin(financialAccounts, and(eq(financialAccounts.id, ledgerTransactions.financialAccountId), eq(financialAccounts.tenantId, tenantId)))
    .where(and(eq(ledgerTransactions.tenantId, tenantId), eq(ledgerTransactions.isLocked, true), gte(ledgerTransactions.transactionDate, `${year}-01-01`), lt(ledgerTransactions.transactionDate, `${year + 1}-01-01`)));
  if (rows.some(({ account, bank }) => !/^\d{1,8}$/.test(account.accountNumber) || !bank.accountingCode || !/^\d{1,8}$/.test(bank.accountingCode))) return new Response("DATEV-Export benötigt für alle Sachkonten und Finanzkonten eine numerische Kontonummer (Finanzkonto: accountingCode).", { status: 409 });
  const now = new Date();
  const timestamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}`;
  const header = ["EXTF",700,21,"Buchungsstapel",13,timestamp,"","RE","","",advisor,client,`${year}0101`,4,`${year}0101`,`${year}1231`,"Garten CRM","WD",1,0,0,"EUR","","","","","03","","","",""];
  const columns = ["Umsatz (ohne Soll/Haben-Kz)","Soll/Haben-Kennzeichen","WKZ Umsatz","Kurs","Basis-Umsatz","WKZ Basis-Umsatz","Konto","Gegenkonto (ohne BU-Schlüssel)","BU-Schlüssel","Belegdatum","Belegfeld 1","Belegfeld 2","Skonto","Buchungstext","Postensperre","Diverse Adressnummer","Geschäftspartnerbank","Sachverhalt","Zinssperre","Beleglink","Beleginfo - Art 1","Beleginfo - Inhalt 1","Beleginfo - Art 2","Beleginfo - Inhalt 2","Beleginfo - Art 3","Beleginfo - Inhalt 3","Beleginfo - Art 4","Beleginfo - Inhalt 4","Beleginfo - Art 5","Beleginfo - Inhalt 5","Beleginfo - Art 6","Beleginfo - Inhalt 6","Beleginfo - Art 7","Beleginfo - Inhalt 7","Beleginfo - Art 8","Beleginfo - Inhalt 8","KOST1 - Kostenstelle","KOST2 - Kostenstelle","Kost-Menge","EU-Land u. USt-ID","EU-Steuersatz","Abw. Versteuerungsart","Sachverhalt L+L","Funktionsergänzung L+L","BU 49 Hauptfunktionstyp","BU 49 Hauptfunktionsnummer","BU 49 Funktionsergänzung","Zusatzinformation - Art 1","Zusatzinformation - Inhalt 1"];
  const data = rows.map(({ tx, line, account, bank }) => {
    const fields = Array<string | number>(49).fill("");
    fields[0] = (line.amountCents / 100).toFixed(2).replace(".", ",");
    fields[1] = line.direction === "income" ? "S" : "H";
    fields[2] = "EUR";
    fields[6] = bank.accountingCode!;
    fields[7] = account.accountNumber;
    fields[9] = dateValue(tx.transactionDate);
    fields[10] = tx.receiptReference ?? tx.id.slice(0, 20);
    fields[13] = tx.description.slice(0, 60);
    fields[47] = "Sphäre";
    fields[48] = account.sphere;
    return fields.map(quote).join(";");
  });
  const csv = `\uFEFF${header.map(quote).join(";")}\r\n${columns.map(quote).join(";")}\r\n${data.join("\r\n")}`;
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="EXTF_Buchungsstapel_${year}.csv"`, "Cache-Control": "private, no-store" } });
}
