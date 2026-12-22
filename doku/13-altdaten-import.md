# 13 – Altdaten importieren

## Ziel

Bestehende Daten aus Excel oder einer Tabelle werden in die App übernommen – Schritt für Schritt mit Vorschau und Spaltenzuordnung.

## Wer darf das?

Nur Rollen mit dem passenden Schreibrecht sehen die Importkarten (z. B. Zähler nur mit Zählerrecht).

## Unterstützte Importe

1. **Mitglieder** – Mitgliedsnummer, Name, Anschrift, E-Mail.
2. **Parzellen**.
3. **Verträge** – ordnet vorhandene Mitglieder und Parzellen zu.
4. **SEPA-Mandate** – IBAN und BIC werden geprüft und verschlüsselt gespeichert.
5. **Anfangszählerstände** – Ablesungen werden chronologisch importiert.

## Dateiformate und Grenzen

- **CSV** oder **XLSX** (erstes Tabellenblatt)
- Maximal **5.000 Zeilen** bzw. **5 MB**
- Die erste Zeile enthält die Spaltennamen.

## Schritte

1. Öffne den Bereich des Datentyps (z. B. **Mitglieder**) und klicke auf **Altdaten als CSV oder XLSX importieren**.
2. Datei auswählen.
3. Die Anwendung erkennt die Spalten automatisch. Prüfe die Zuordnung und korrigiere sie bei Bedarf (Auswahl **Nicht importieren** für unbenutzte Spalten).
4. Die **Vorschau** zeigt die ersten fünf Zeilen. Kontrolliere sie.
5. Import starten.
6. Das Ergebnis meldet importierte Zeilen und übersprungene bzw. fehlerhafte Zeilen einzeln.

## Regeln bei Duplikaten

- Mitgliedsnummern, die schon existieren, werden **übersprungen** und gemeldet.
- Parzellen, die schon existieren, werden übersprungen.
- Doppelte Vertragsnummern werden übersprungen.
- Eine Parzelle mit aktivem Vertrag wird für einen zweiten Vertrag nicht erneut vergeben.
- Zählerstände: doppelte oder rückläufige Stände werden gemeldet.

## Reihenfolge

Importiere in dieser Reihenfolge: **Mitglieder → Parzellen → Verträge → SEPA-Mandate → Anfangszählerstände**. So finden die späteren Importe ihre Bezüge.

## Häufige Fehler

- **Datei zu groß**: Aufteilen in mehrere Dateien.
- **Spalte wird nicht erkannt**: Spaltennamen in der Datei an die erwarteten Begriffe angleichen oder manuell zuordnen.
- **Vertrag wird nicht importiert**: Mitglied bzw. Parzelle existiert noch nicht. Vorher importieren.
