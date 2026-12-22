# 07 – Bankimport und Zahlungszuordnung

## Ziel

Kontoumsätze der Bank werden importiert. Eingehende Zahlungen werden den offenen Rechnungen zugeordnet. Eine Zahlung kann auch auf mehrere Rechnungen verteilt werden.

## Wer darf das?

Kassenwart und Vorstand.

## Unterstützte Dateien

- **CSV** mit Datum/Buchungstag und Betrag
- **CAMT.053 XML** (Kontoauszug im Standardformat der Banken)
- Maximal **5 MB**

## Schritte: Import

1. Öffne **Finanzen & EÜR** → Abschnitt **Bankumsätze importieren**.
2. **Ziel-Finanzkonto** wählen (das Konto, zu dem die Umsätze gehören).
3. Datei auswählen und importieren.
4. Die Umsätze erscheinen in der Liste mit Datum, Betrag und Verwendungszweck bzw. Name.

## Schritte: Zuordnung

1. Im Abschnitt **Bankabgleich** bei einem Eingang **Rechnung zuordnen…** wählen.
2. Die passende offene Rechnung auswählen.
3. Im Feld **Teilbetrag €** den Betrag eintragen, der auf diese Rechnung entfällt. Bei einer Sammelzahlung mehrere Rechnungen nacheinander wählen.
4. Speichern.

Ergebnis:
- Vollständig bezahlte Rechnungen werden als **bezahlt** markiert.
- Überzahlungen bleiben als **Guthaben** sichtbar (Spalte **Zuordnung / Guthaben**) und lassen sich später verrechnen.
- Eine teilbezahlte Rechnung wird als **teilweise bezahlt** geführt.

## Häufige Fehler

- **Import schlägt fehl**: Datei zu groß (über 5 MB) oder falsches Format. CSV-Trennzeichen und Spaltennamen prüfen.
- **Umsatz nicht zuordenbar**: Rechnung ist nicht festgeschrieben (nur festgeschriebene Rechnungen sind offen).
- **Teilbetrag überschreitet den Restbetrag**: Der Teilbetrag darf den offenen Rechnungsbetrag nicht übersteigen.

## Hinweis

Negative Umsätze (Abbuchungen, Rücklastschriften) werden nicht hier zugeordnet, sondern über **Rücklastschrift** (Anleitung 08).
