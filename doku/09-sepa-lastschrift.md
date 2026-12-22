# 09 – SEPA-Lastschrift (pain.008)

## Ziel

Festgeschriebene Rechnungen werden per SEPA-Lastschrift eingezogen. Die Anwendung erzeugt eine Einzugsdatei im Format **pain.008**, die du bei deiner Bank einreichst.

## Wer darf das?

Kassenwart (Recht **SEPA verwalten**). Vorstand ebenfalls.

## Voraussetzungen

- Das Mitglied hat ein **SEPA-Mandat** (Mandatsreferenz, Unterschriftsdatum, IBAN, BIC optional).
- Die Rechnung ist **festgeschrieben** und noch nicht exportiert.
- Die **Gläubiger-ID** des Vereins ist in den Vereinseinstellungen eingetragen. Ohne sie fehlen in der Einzugsdatei wichtige Angaben.

## Schritte: SEPA-Mandat anlegen

1. Öffne **Finanzen & EÜR** → Abschnitt **SEPA-Mandate**.
2. **SEPA-Mandat hinzufügen**: Mitglied auswählen, Mandatsreferenz, Unterschrift am (Datum), IBAN und BIC eintragen. Die Felder heißen dort **Mandatsreferenz**, **IBAN des Zahlers** und **BIC (optional)**.
3. Speichern. Die IBAN wird verschlüsselt gespeichert.

## Schritte: Einzugsdatei erzeugen

1. Öffne **Finanzen & EÜR** → Abschnitt **Festgeschriebene Rechnungen für SEPA**.
2. Die gewünschten Rechnungen anhaken (ohne Auswahl ist der Export gesperrt).
3. **Einzug am** wählen (Fälligkeit der Lastschrift).
4. **pain.008 exportieren** klicken.
5. **Datei herunterladen** und bei der Bank einreichen.

Die Datei kann später erneut heruntergeladen werden. Eine Rechnung wird nur **einmal** in eine Lastschriftdatei aufgenommen.

## Sequenztyp (FRST / RCUR)

- Die **erste** Lastschrift eines Mandats ist FRST.
- Nach vollständigem Zahlungsausgleich wechselt das Mandat automatisch auf RCUR (Folgelastschrift).

## Vorankündigung

Vor dem Einzug muss das Mitglied über den Einzug informiert werden (Vorankündigung). Die App zeigt die **SEPA-Vorankündigung** an, versendet sie aber **nicht automatisch**. Versand über Vorlagen und Sammelversand (Anleitung 15/16).

## Häufige Fehler

- **Export ohne Auswahl**: Mindestens eine Rechnung anhaken.
- **Mandat fehlt**: Ohne aktives Mandat wird das Mitglied nicht eingezogen.
- **Gläubiger-ID fehlt**: In den Vereinseinstellungen nachtragen und den Export erneut starten.
