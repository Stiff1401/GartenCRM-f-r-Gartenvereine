# GartenCRM – Anleitungen (How-to)

Diese Anleitungen erklären, wie du die einzelnen Funktionen der Anwendung Schritt für Schritt nutzt. Jede Datei behandelt genau einen Bereich.

## Vor dem Start

- Anmelden unter `/login`. Welche Bereiche du siehst, hängt von deiner Rolle ab (Vorstand, Kassenwart, Schriftführung usw.). Fehlt ein Menüpunkt, fehlt dir die Berechtigung – bitte den Vorstand fragen.
- Die Beträge werden in Euro erfasst. Datumsangaben im Format `TT.MM.JJJJ` bzw. über den Datumswähler.
- Festgeschriebene Finanzdaten können nicht mehr geändert werden. Fehler werden durch Storno bzw. Gutschrift korrigiert (siehe Anleitung Rechnungen & Gutschriften).

## Finanzen

| Nr. | Anleitung | Kurzbeschreibung |
|---|---|---|
| 01 | [Finanzkonten und Kontenrahmen](01-finanzkonten-und-kontenrahmen.md) | Bank-/Kassenkonten, Sachkonten, steuerliche Sphären, DATEV-Kontonummern |
| 02 | [Buchungen erfassen und festschreiben](02-buchungen-erfassen-und-festschreiben.md) | Entwurf prüfen, festschreiben, Buchung auf mehrere Konten aufteilen |
| 03 | [Belege hochladen](03-belege-hochladen.md) | PDF oder Bild an eine Buchung hängen |
| 04 | [EÜR und Budget](04-eur-und-budget.md) | Einnahmen-Überschuss-Rechnung und Jahresbudget je Sachkonto |
| 05 | [Ersatzgeld in die Abrechnung übernehmen](05-ersatzgeld-abrechnung.md) | Fehlstunden in Rechnungsentwürfe überführen |
| 06 | [Rechnungen und Gutschriften](06-rechnungen-und-gutschriften.md) | Rechnungen festschreiben, PDF-Archiv, Gutschriften |
| 07 | [Bankimport und Zahlungszuordnung](07-bankimport-und-zahlungszuordnung.md) | CSV/CAMT.053 importieren, Zahlungen Rechnungen zuordnen |
| 08 | [Rücklastschriften](08-ruecklastschriften.md) | Zurückgebuchte Lastschrift erfassen, Gebühr hinterlegen |
| 09 | [SEPA-Lastschrift (pain.008)](09-sepa-lastschrift.md) | SEPA-Mandate, Einzugsdatei erstellen |
| 10 | [Spendenbelege](10-spendenbelege.md) | Zuwendungen erfassen, Vorlage, signiertes PDF archivieren |
| 11 | [Mahnwesen](11-mahnwesen.md) | Mahnregeln, Mahnentwürfe, Versand vermerken |
| 12 | [DATEV-Export](12-datev-export.md) | Buchungsstapel als CSV für den Steuerberater |

## Daten und Kommunikation

| Nr. | Anleitung | Kurzbeschreibung |
|---|---|---|
| 13 | [Altdaten importieren](13-altdaten-import.md) | Mitglieder, Parzellen, Verträge, SEPA-Mandate, Zählerstände per CSV/XLSX |
| 14 | [Dokumentenablage](14-dokumentenablage.md) | Vereinsdokumente hochladen und freigeben |
| 15 | [Vorlagen mit Platzhaltern](15-vorlagen-mit-platzhaltern.md) | Brief- und E-Mail-Vorlagen erstellen |
| 16 | [Sammelversand](16-sammelversand.md) | E-Mail-Läufe, Sammel-PDF und Adressetiketten |
| 17 | [Vereinskalender](17-vereinskalender.md) | Termine, Einladungslisten, iCal-Export |
| 18 | [DSGVO-Werkzeuge](18-dsgvo-werkzeuge.md) | Datenexport und Anonymisierung ehemaliger Mitglieder |

## Mitgliederportal

| Nr. | Anleitung | Kurzbeschreibung |
|---|---|---|
| 19 | [Mitgliederportal einrichten](19-mitgliederportal-einrichten.md) | Für Vorstand: Mitglied anlegen und einladen |
| 20 | [Mitgliederportal nutzen](20-mitgliederportal-nutzen.md) | Für Mitglieder: Kontaktdaten, Verträge, Dokumente, Zählerstand mit Foto |

## Wichtige Hinweise

- **Anzeigefehler behoben**: Umlaute und Sonderzeichen in der Oberfläche waren fehlerhaft kodiert und wurden korrigiert. Falls du irgendwo noch falsche Zeichen siehst, melde die Stelle.

- **Spendenbelege** sind Prüfentwürfe. Die Anwendung erzeugt keine amtliche BMF-Zuwendungsbestätigung; die unterschriebene Bestätigung wird hochgeladen (Anleitung 10).
- **Mahnungen und SEPA-Vorankündigungen** werden nicht automatisch versendet. Du versendest sie selbst und vermerkst den Versand in der App.
- **DATEV-Export und SEPA-Datei** setzen gepflegte Stammdaten voraus (Kontonummern, Mandate). Fehlt etwas, bricht die Anwendung mit einer Meldung ab, statt eine unvollständige Datei zu erzeugen.
