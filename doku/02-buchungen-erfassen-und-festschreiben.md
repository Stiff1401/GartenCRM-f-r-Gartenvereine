# 02 – Buchungen erfassen und festschreiben

## Ziel

Du erfasst Einnahmen und Ausgaben, prüfst sie und schreibst sie fest. Erst festgeschriebene Buchungen zählen in der EÜR und im Kontostand und sind GoBD-konform unveränderbar.

## Wer darf das?

Kassenwart und Vorstand.

## Ablauf in drei Schritten

1. **Erfassen** – Buchung wird als **Entwurf** gespeichert. Entwürfe zählen noch nicht.
2. **Prüfen** – Betrag, Datum, Konto und Sphäre kontrollieren.
3. **Festschreiben** – Die Buchung wird gesperrt. Die Anwendung berechnet einen Prüfwert (SHA-256) über Datensatz und Kontierung.

## Schritte: Buchung erfassen

1. Öffne **Finanzen & EÜR** und finde den Bereich **Buchungen** bzw. das Formular zur Erfassung.
2. **Einnahme oder Ausgabe** wählen.
3. **Bank- / Kassenkonto** wählen.
4. **Datum** bzw. **Wertstellung** eingeben.
5. **Buchungstext** eingeben (z. B. „Pacht 2026 Parzelle 12“).
6. **Betrag €** eingeben.
7. **Sachkonto / Sphäre** wählen.
8. Optional **Belegnummer / Ablagehinweis** eintragen (z. B. „RE-2026-014“).
9. Speichern. Die Buchung steht als Entwurf in der Liste.

## Buchung auf mehrere Konten aufteilen

Ein Betrag kann auf mehrere Sachkonten verteilt werden, z. B. eine Sammelzahlung mit Pacht und Wasser.

1. Im Buchungsformular **Position hinzufügen** klicken.
2. Je Position Sachkonto (mit Sphäre), Betrag und Buchungstext eingeben.
3. Die Summe der Positionen muss dem Gesamtbetrag entsprechen – sonst wird nicht gespeichert.
4. Eine Position mit **Position entfernen** löschen.

## Schritte: Festschreiben

1. Entwurf in der Liste öffnen bzw. über den Button **Festschreiben** bestätigen.
2. Der Status wechselt auf **Festgeschrieben** und zeigt die ersten Zeichen des Prüfwerts (z. B. „Festgeschrieben · 3fa9c1b2e0…“).
3. Ab jetzt sind Betrag, Konto und Sphäre gesperrt.

## Häufige Fehler

- **Aufteilung stimmt nicht**: Summe der Positionen weicht vom Gesamtbetrag ab. Beträge prüfen.
- **Buchung ist gesperrt**: Festgeschriebene Buchungen werden nicht geändert. Korrektur über eine neue Gegenbuchung bzw. über die Rechnungs-Gutschrift (Anleitung 06).
- **Keine Belegreferenz**: Für festgeschriebene Buchungen mit Belegpflicht muss ein Beleg hinterlegt sein (Anleitung 03).

## Tipp

Festschreiben erst, wenn Betrag und Konto wirklich stimmen. Ein Entwurf lässt sich noch verwerfen oder ändern.
