# 15 – Vorlagen mit Platzhaltern

## Ziel

Du erstellst wiederverwendbare Briefe und E-Mails. Beim Versand setzt die Anwendung Platzhalter wie Name, Parzelle oder Rechnungsnummer automatisch für jeden Empfänger ein.

## Wer darf das?

Rollen mit Recht auf Dokumente bzw. Versand.

## Schritte: Vorlage anlegen

1. Öffne **Dokumente & Versand** → Bereich **Vorlagen**.
2. **Vorlagenname** eingeben (z. B. „Zahlungserinnerung“).
3. **Art** wählen (z. B. Brief oder E-Mail).
4. Bei E-Mail: **Betreff (E-Mail)** eintragen.
5. Im Feld **HTML-Nachricht / Brieftext** den Text schreiben.
6. Speichern.

## Verfügbare Platzhalter

Schreibe den Platzhalter exakt in doppelten geschweiften Klammern, z. B. `{{member.fullName}}`.

| Platzhalter | Bedeutung |
|---|---|
| `{{member.fullName}}` | Vor- und Nachname |
| `{{member.firstName}}` | Vorname |
| `{{member.lastName}}` | Nachname |
| `{{member.memberNumber}}` | Mitgliedsnummer |
| `{{member.street}}` | Straße und Hausnummer |
| `{{member.postalCode}}` | PLZ |
| `{{member.city}}` | Ort |
| `{{plot.number}}` | Parzellennummer |
| `{{plot.facility}}` | Name der Anlage |
| `{{invoice.number}}` | Rechnungsnummer |
| `{{invoice.totalFormatted}}` | Rechnungsbetrag mit Euro-Zeichen |
| `{{sepa.mandateRef}}` | SEPA-Mandatsreferenz |
| `{{tenant.name}}` | Name des Vereins |

Der Betreff unterstützt `{{member.fullName}}` und `{{tenant.name}}`.

## Tipps

- Platzhalter genau so schreiben. Ein Tippfehler bleibt im Brief stehen, z. B. `{{member.fulName}}` wird leer ersetzt.
- Vor dem Versand eine Vorschau mit einem Mitglied prüfen.
- Werte werden für die Ausgabe in HTML maskiert. Sonderzeichen wie `<` werden korrekt dargestellt.

## Häufige Fehler

- **Leere Stelle im Brief**: Das Datenfeld ist beim Mitglied leer (z. B. keine Anschrift). Stammdaten ergänzen.
- **Platzhalter bleibt sichtbar**: Name falsch geschrieben; siehe Tabelle.
