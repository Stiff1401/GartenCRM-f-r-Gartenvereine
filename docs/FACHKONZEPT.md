# Fachkonzept & Architektur: Gartenverein-CRM (Multi-Tenant SaaS)

> **Status:** Abgestimmt (Anforderungsinterview abgeschlossen)  
> **Zielgruppe:** Kleingarten- und Gartenvereine (Vorstand & Fachrollen), betrieben als Multi-Tenant SaaS  
> **Architektur-Leitlinie:** Vollständiges Datenmodell & Fachkonzept für alle Module vor der Implementierung, modulare und GoBD-konforme Umsetzung in Fullstack TypeScript.

---

## 1. Produktvision, Betriebsmodell & Mandantenfähigkeit

### 1.1 Multi-Tenant SaaS-Architektur
- **Mandant (`Tenant`):** Jeder Gartenverein ist ein isolierter Mandant mit eigener `tenant_id` auf allen fachlichen Tabellen (erzwungen über Service-Layer-Kontext und optional PostgreSQL Row-Level Security).
- **Onboarding & Lifecycle:**
  1. **Self-Service-Testphase:** Vereine können sich selbst registrieren und erhalten eine zeitlich/funktional begrenzte Trial-Phase (z. B. 30 Tage, Demo-Daten optional).
  2. **Manuelle Freischaltung & Abrechnung:** Der Plattform-Betreiber (`SuperAdmin`) prüft im Betreiber-Cockpit neue Registrierungen, weist Tarife/Limits zu (z. B. nach Parzellenanzahl), schaltet Vereine aktiv/inaktiv und verwaltet Plattform-Rechnungen.
- **Vereins-Branding (`TenantSettings`):**
  - Vereinsname, Registergericht/VR-Nummer, Gemeinnützigkeits-/Freistellungsbescheid-Daten (Finanzamt, Steuernummer, Datum), Gläubiger-ID, Vereinsbankverbindung(en).
  - Logo, Briefkopf/Fußzeile für DIN-5008-Dokumente.
  - Eigener E-Mail-Absender (eigener SMTP-Zugang mit verschlüsselten Zugangsdaten oder verifizierte Absenderadresse über Plattform-Mailer).

### 1.2 Empfohlener Tech-Stack (Fullstack TypeScript)
| Schicht | Technologie | Begründung |
|---|---|---|
| **Framework** | Next.js (App Router, TypeScript) | Einheitlicher Fullstack (UI, Server Actions / Route Handlers, API), schnelle Entwicklung |
| **UI & Styling** | React, Tailwind CSS, shadcn/ui | Responsiv für Desktop (Vorstand) & Smartphone (Ablesung, Arbeitseinsatz, Begehung) |
| **Datenbank** | PostgreSQL | Strenge Relationen, `NUMERIC`-Typen für Geld/Zähler, JSONB für flexible Vorlagen/Lageplan-Polygone, RLS |
| **ORM & Migrationen** | Drizzle ORM (oder Prisma) | Typsichere Queries, saubere SQL-Migrationen, volle Kontrolle über Transaktionen & Locking |
| **Auth & RBAC** | Auth.js / Lucia / eigene Session-Auth | Mandantenfähige Sessions, vorbereitet für späteres Mitglieder-/Pächterportal |
| **PDF & Seriendruck** | Playwright (HTML/CSS -> PDF) oder Typst / `@react-pdf/renderer` | Exakte DIN-5008-Briefe, Bescheide, Schätzprotokolle, Spendenbescheinigungen & Sammel-PDFs |
| **Hintergrundjobs** | BullMQ (Redis) oder PostgreSQL-Job-Queue (pg-boss) | Asynchroner E-Mail-Massenversand, Sammel-PDF-Generierung, SEPA-/DATEV-Exporte, Bank-Import |
| **Dateispeicher** | S3-kompatibler Object Storage (z. B. MinIO/Hetzner/S3) | GoBD-Belege, Begehungsfotos, Lagepläne, generierte Rechnungs-PDFs |
| **Deployment** | Docker / Docker Compose (Cloud- & Self-Host-ready) | Reproduzierbare Container für App, Worker, PostgreSQL, Redis, MinIO |

---

## 2. Rollen, Berechtigungen & DSGVO

### 2.1 Mandantenübergreifende Identität & Portalerweiterbarkeit
- Ein `User` besitzt globale Login-Daten (E-Mail, Passwort-Hash/MFA) und kann über `TenantMembership` einem oder mehreren Vereinen angehören (z. B. Bezirksrechner oder Vorstandsmitglied in zwei Vereinen).
- **Erweiterbarkeit für späteres Mitgliederportal:** Das Datenmodell trennt `User` (Login-Account) strikt von `Member` (Vereinsmitglied/Pächter/Bewerber). Ein `Member` kann später optional über `user_id` verknüpft werden, um ein Self-Service-Portal freizuschalten, ohne die Kernstrukturen umzubauen.

### 2.2 Rollen- und Rechtematrix (RBAC)
Berechtigungen werden granular über Permissions (`resource:action`) gesteuert und über vordefinierte Rollen pro Verein gebündelt (durch den Vereins-Admin anpassbar):

| Bereich / Ressource | Vorstand / Admin | Kassenwart | Schriftführer | Wasser-/Stromwart | Gartenfachberater | Bau-/Wegeobmann |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| **Vereinseinstellungen & Benutzer** | Voll | Lesen | Lesen | – | – | – |
| **Anlagen, Zonen & Lageplan** | Voll | Lesen | Voll | Lesen | Lesen | Lesen |
| **Parzellen (Stammdaten)** | Voll | Lesen | Voll | Lesen | Lesen | Lesen |
| **Mitglieder (Stammdaten/Kontakt)** | Voll | Lesen | Voll | Eingeschränkt* | Eingeschränkt* | Eingeschränkt* |
| **Pachtverträge, Kündigung, Warteliste** | Voll | Lesen | Voll | – | Lesen | – |
| **Begehungen & Mängel (inkl. Fotos)** | Voll | – | Lesen | – | Voll | Lesen |
| **Wertermittlung / Schätzprotokoll** | Voll | Lesen | Voll | – | Voll | – |
| **Zähler & Ablesungen** | Voll | Lesen | – | Voll | – | – |
| **Arbeitsstunden & Einsätze** | Voll | Lesen | Lesen | – | – | Voll |
| **Abrechnung, Rechnungen & Mahnwesen** | Voll | Voll | – | – | – | – |
| **SEPA-Mandate, Bankdaten & EÜR/SKR** | Voll | Voll | – | **Kein Zugriff** | **Kein Zugriff** | **Kein Zugriff** |
| **Dokumente, Vorlagen & Versand** | Voll | Finanzen | Voll | – | Begehungen | Einsätze |
| **GoBD Audit-Log & DSGVO-Tools** | Voll | Lesen (Finanz) | – | – | – | – |

*\*Eingeschränkt: Fachrollen sehen nur Name/Parzelle/Erreichbarkeit zur Aufgabenerfüllung, keine Bank-/SEPA-/Geburts-/Steuerdaten.*

### 2.3 DSGVO & Aufbewahrungspflichten
- **Auskunftsexport (Art. 15 DSGVO):** Ein-Klick-Export aller personenbezogenen Daten eines `Member` (Stammdaten, Verträge, Abrechnungen, Mails, Begehungen) als strukturiertes JSON/PDF.
- **Lösch- & Anonymisierungskonzept:**
  - Ausgeschiedene Mitglieder ohne offene Posten/Fristen können anonymisiert werden.
  - **Konflikt GoBD vs. DSGVO:** Rechnungen, Buchungen und Spendenbescheinigungen unterliegen 10-jähriger steuerlicher Aufbewahrungsfrist. Lösung: Buchungs- und Rechnungs-Snapshots bleiben unverändert für die GoBD-Prüfung gesperrt, während personenbezogene Stammdaten nach Ablauf der Vereins-/Fristenregel (konfigurierbar) anonymisiert bzw. gesperrt werden.

---

## 3. Fachmodule im Detail

### 3.1 Anlagen, Zonen, Parzellen & Visueller Lageplan
- **Mehrere Gartenanlagen (`Facility`):** Ein Verein kann 1..N räumlich getrennte Anlagen verwalten (z. B. „Anlage Nord“, „Anlage Süd“), jeweils mit eigener Adresse, eigenem Hauptzähler-Setup, eigenen Arbeitsdiensten und eigenem Lageplan.
- **Pachtzonen (`PricingZone`):** Pro Anlage definierbare Zonen/Kategorien mit unterschiedlichem Pachtpreis pro m² (unter Berücksichtigung von Höchstpachtgrenzen nach BKleingG) und optionalen Zusatzflächen (z. B. Pkw-Stellplatz, anteiliges Gemeinschaftsland).
- **Parzelle (`Plot`):**
  - Nummer, Anlage, Zone, Größe (m²), Zusatzflächen (m²), Status (`verpachtet`, `gekündigt`, `frei`, `in_schätzung`, `stillgelegt`), Versorgungsmerkmale (Strom, Saisonwasser, Ganzjahreswasser, Abwassergrube), Laubendaten (Fläche m², Baujahr, Bestandsschutz, Kommentar).
- **Visueller Lageplan (`FacilityMap`):**
  - Upload eines Hintergrundplans (SVG, PNG, JPG oder PDF-Konvertierung).
  - Interaktiver Editor: Parzellen werden als klickbare Polygone/Marker (normalisierte Koordinaten `[x, y]`) auf der Karte platziert.
  - Farbcodierte Statusansichten: Belegungsstatus, offene Mängel, ausstehende Zählerablesung, offene Zahlungen (nur für berechtigte Rollen).

### 3.2 Mitglieder, Pachtverträge, Kaution & Pächterwechsel
- **Mitglieder & Kontakte (`Member`):**
  - Unterstützt: Aktive Pächter, gemeinsame Pächter (z. B. Ehepartner/Lebensgemeinschaft), passive/fördernde Mitglieder ohne Parzelle, Ehrenmitglieder, ausgeschiedene Mitglieder, Bewerber.
  - Stammdaten: Anrede, Name, Adresse, E-Mail, Telefon, Geburtsdatum (wichtig für Altersbefreiung bei Arbeitsstunden!), Eintritts-/Austrittsdatum, bevorzugter Versandkanal (`email` | `post`), Notizen, individuelle Felder.
- **Unterpachtverträge (`Lease` & `LeaseParty`):**
  - Historisierte Verträge je Parzelle mit Vertragsbeginn, Kündigungsdatum, Vertragsende, Vertragsart (Kleingarten-Unterpacht, Sondervertrag).
  - M:N-Zuordnung zu Mitgliedern über `LeaseParty` mit Rolle (`primary_tenant`, `co_tenant`, `billing_recipient`) — auch getrennte oder wechselnde Rechnungsempfänger sind möglich.
- **Kautionen & Gebühren (`SecurityDeposit`):**
  - Erfassung von Kaution/Sicherheitsleistung je Vertrag (Sollbetrag, Einzahlungsdatum, Verwahrkonto, eventuelle Zinsgutschrift, Rückzahlungs-/Verrechnungsprotokoll bei Auszug).
  - Einmalige Gebühren bei Beitritt/Wechsel: Aufnahmegebühr, Wertermittlungsgebühr.
- **Warteliste (`WaitlistEntry`):**
  - Bewerber mit Eingangsdatum, Priorität/Punkten, Wunsch-Anlage, Wunsch-Größe, Budget, Status (`waiting`, `invited`, `accepted`, `declined`, `expired`) und Aktivitätenlog.
- **Strukturierter Pächterwechsel-Workflow & BKleingG-Fristen:**
  1. **Kündigung erfassen:** Kündigungseingang + automatische Fristenprüfung (z. B. nach § 9 Abs. 1 Nr. 1 BKleingG bis 3. Werktag im August zum 30.11. oder ordentliche/außerordentliche Fristen gemäß Satzung/Vertrag).
  2. **Wertermittlung (`Valuation`):** Beauftragung der Schätzkommission, Termin, Einzelpositionen (Laube, Gewächse, Wege/Einfriedung, Abzüge für Mängel/Entrümpelung), Gesamtschätzwert, Unterschriften/PDF-Protokoll.
  3. **Zwischenablesung & Endabrechnung:** Zählerstände zum Stichtag erfassen, anteilige Pacht/Umlagen berechnen, Kaution gegen offene Forderungen/Mängel verrechnen.
  4. **Nachfolger zuweisen:** Bewerber aus Warteliste übernehmen -> neuer `Lease` entsteht nahtlos, Vorvertrag wird sauber archiviert.

### 3.3 Gartenbegehung & Mängel-Tracking
- **Begehung (`Inspection`):** Anlage, Datum, Prüfer (Gartenfachberater/Vorstand), Anlass (Regelbegehung, Pächterwechsel, Beschwerde).
- **Mängel (`Defect`):**
  - Verknüpft mit Parzelle & Begehung, Kategorie (z. B. `Drittelregelung / kleingärtnerische Nutzung`, `Hecken-/Wegepflege`, `unerlaubte Baulichkeit`, `Verwahrlosung`), Schweregrad, Beschreibung, Foto-Anhänge (S3).
  - **Fristen & Eskalation:** Beseitigungsfrist, Nachkontrolltermin, Status (`open`, `reminded`, `warning_sent`, `resolved`, `deducted_in_valuation`).
  - Direkte Generierung von Mängelrügen / Abmahnungen aus Dokumentenvorlagen.

### 3.4 Verbrauch, Zähler & Nebenkostenumlage
- **Zählerhierarchie (`Meter`):**
  - Typen: `water` (Wasser), `electricity` (Strom), `wastewater` (Abwasser), `other`.
  - Ebenen (`scope`):
    - `facility_main`: Hauptzähler einer Anlage (Einspeisepunkt vom Versorger)
    - `common`: Gemeinschaftszähler (z. B. Vereinsheim, Pumpe, Wegebeleuchtung)
    - `plot`: Parzellenzähler (0..N Zähler pro Parzelle, z. B. Hausstrom + Brunnenwasser)
  - Attribute: Zählernummer, Eichfrist/Ablaufdatum, Wandler-/Faktor, Einbau-/Ausbaudatum, Anfangsstand, Status (`active`, `replaced`, `inactive`).
- **Zählerwechsel & Zwischenablesung (`MeterReading`):**
  - Typen: `annual` (Jahresablesung), `interim` (Zwischenablesung bei Pächterwechsel), `replacement_out` (Ausbau alter Zähler), `replacement_in` (Einbau neuer Zähler), `estimated` (Schätzung bei fehlender Meldung).
  - Historisierte Kette `replaced_meter_id` stellt sicher, dass bei Zählerwechsel im Jahr beide Teilverbräuche exakt summiert werden.
  - Plausibilitätsprüfung bei Eingabe (Warnung bei Rückwärtslauf außer Überlauf, extrem hohem/niedrigem Verbrauch im Vorjahresvergleich).
- **Mobile Ablese-Ansicht:**
  - Für Smartphone optimierte Begehungs-/Ableseroute (sortiert nach Anlage & Parzellennummer), Schnell-Eingabe-Tastatur, optionales Zählerfoto, Offline-Zwischenspeicher im Browser (IndexedDB Sync bei Netzverlust in der Gartenanlage).
- **Differenz-/Schwundumlage & Pauschalen (`CostAllocationRule`):**
  - Pro Anlage & Abrechnungsperiode:
    $$\text{Differenz} = \text{Verbrauch}_{\text{Hauptzähler}} - \sum \text{Verbrauch}_{\text{Parzellen}} - \sum \text{Verbrauch}_{\text{Gemeinschaft}}$$
  - Die Differenz (Rohrverlust/Schwund/Messungenauigkeit) kann wahlweise:
    - gleichmäßig pro versorgter Parzelle,
    - nach Parzellengröße (m²),
    - proportional zum gemessenen Verbrauch, oder
    - über eine angepasste Grund-/Zählergebühr umgelegt werden.
  - **Umlagen & Pauschalen:** Konfigurierbare Kostenpositionen (Grundgebühr Wasser/Strom, Versicherung, Grundsteuer A, Müll, Verbandsbeitrag, Pacht) mit Berechnungsmodus (`fixed_per_plot`, `per_sqm`, `per_active_member`, `per_meter`, `per_consumption_unit`) und Zuordnung auf das passende SKR-Erlöskonto.

### 3.5 Arbeitsstunden / Pflichtstunden
- **Konfigurationsprofil pro Verein (`WorkDutyPolicy`):**
  - Bezugsbasis: `per_plot` (z. B. 10 Std./Parzelle) oder `per_member` (z. B. 8 Std./Vollpächter).
  - Ersatzgeldsatz pro nicht geleisteter Fehlstunde (z. B. 15–30 €/Std., optional gestaffelt).
  - Jahresabschluss-Regel: `forfeit` (Verfall von Überstunden am Jahresende) oder `carryover` (Übertrag ins Folgejahr, optional gedeckelt).
  - **Automatische Befreiungen:**
    - Altersgrenze (z. B. ab vollendetem 70. Lebensjahr am Stichtag 01.01. oder 31.12.),
    - Amt/Rolle (z. B. gewählter Vorstand / Fachberater befreit oder reduziertes Soll),
    - Individuelle Befreiungen (`WorkExemption`) mit Grund (Krankheit/Attest, Schwerbehinderung), Prozentsatz (z. B. 50 % oder 100 %) und Zeitraum.
- **Arbeitseinsätze & Erfassung (`WorkEvent` & `WorkLog`):**
  - Planung von Arbeitseinsätzen (Datum, Dauer, max. Helfer, benötigtes Werkzeug, Anlage).
  - **Mobile Abhaken-Liste:** Bau-/Wegeobmann sieht die Teilnehmerliste auf dem Handy, hakt Erschienene ab und erfasst die tatsächlichen Stunden (inkl. spontaner Helfer).
  - Einzel-/Sonderleistungen (z. B. Hecke schneiden für kranken Nachbarn, Reparatur im Vereinsheim) mit Bestätigungs-Workflow.
  - **Jahresabrechnung:** Berechnet automatisch `Soll - Befreiung - Ist - Übertrag_Vorjahr = Fehl-/Überstunden` und übergibt offenes Ersatzgeld direkt als Rechnungsposition.

### 3.6 Finanzen, Buchhaltung (SKR42/49), SEPA & GoBD
- **Steuerliche Sphären & Kontenrahmen (`Account`):**
  - Vorinstallierte Kontenpläne für **SKR42** (Standard ab 2023/2025) und **SKR49** (Bestandsvereine), anpassbar pro Verein.
  - Jedes Konto ist zwingend einer der 4 gemeinnützigkeitsrechtlichen Sphären zugeordnet:
    1. `ideell` (Mitgliedsbeiträge, Spenden, Ehrungen, Verbandsabgaben)
    2. `vermoegensverwaltung` (Pachteinnahmen/-ausgaben, Zinsen)
    3. `zweckbetrieb` (kleingärtnerische Förderung, ggf. Gemeinschaftsanlagen/Schulungen)
    4. `wirtschaftlicher_geschaeftsbetrieb` (Vereinsheim-Bewirtung, Feste mit Gewinnerzielung, Werbung – inkl. USt-Logik falls Kleinunternehmergrenze überschritten)
    - *(zzgl. Durchlaufposten/Verrechnungskonten für Kautionen & weitergeleitete Verbrauchsabgaben)*
- **Kassenführung & EÜR (`LedgerTransaction` & `LedgerLine`):**
  - Verwaltung beliebig vieler Geldkonten (`FinancialAccount`: Girokonto, Sparkonto/Kaution, Barkasse).
  - Einnahmen-/Ausgabenbuchungen mit Pflicht-Belegverknüpfung (PDF/Foto-Upload), Belegdatum, Wertstellung, Kontierung & Split-Buchungen (eine Zahlung auf mehrere Sachkonten/Sphären aufteilbar).
  - Auswertungen: Kassenbericht nach Konten, **EÜR** (Einnahmen-Überschuss-Rechnung) gegliedert nach den 4 Sphären, Soll-Ist-Vergleich zum Haushaltsplan (Budgetierung).
- **Spendenbescheinigungen (`DonationReceipt`):**
  - Geld- und Sachzuwendungsbestätigungen nach amtlichem BMF-Muster, verknüpft mit dem hinterlegten Freistellungsbescheid des Vereins, fortlaufender Nummer, PDF-Archivierung und GoBD-Festschreibung.
- **Abrechnungslauf (`BillingRun`) & Rechnungen (`Invoice`):**
  - **Jahresabrechnung (Massenlauf):** Stichtagsbezogene Berechnung aller aktiven/unterjährig ausgeschiedenen Verträge: Pacht (zeitanteilig pro Tag/Monat bei Wechsel), Mitgliedsbeiträge, Pauschalen/Umlagen, Zählerverbrauch + Schwundumlage abzgl. geleisteter Vorauszahlungen, Arbeitsstunden-Ersatzgeld.
  - **Einzelrechnungen & Gutschriften:** Aufnahmegebühr, Wertermittlungsgebühr, Zwischenabrechnung, Stornorechnungen.
  - **2-Stufen-Freigabe:**
    1. *Entwurf (`draft`):* Vollständige Prüfliste, Plausibilitätswarnungen (z. B. fehlender Zählerstand), bearbeitbar/neu berechenbar.
    2. *Festgeschrieben (`posted`):* GoBD-Sperre (unveränderlich), Vergabe fortlaufender Rechnungsnummern, Erzeugung & Archivierung des Original-PDFs. Korrekturen ab hier ausschließlich über Storno-Rechnung/Gutschrift (`credit_note`).
- **SEPA-Lastschrift & Bankumsatz-Import:**
  - `SepaMandate`: Mandatsreferenz, Datum, Basislastschrift (CORE), IBAN/BIC (validiert), Status (`active`, `revoked`, `expired`), Pre-Notification automatisch auf Rechnung/Bescheid.
  - **SEPA-XML-Export:** Generierung standardkonformer ISO-20022-Dateien (`pain.008.001.02` / `pain.008.001.08`) für fällige Lastschriften (inkl. Bündelung nach Fälligkeitsdatum und Statusübergang zu `collected_pending`).
- **Bankumsatz-Import (`BankStatementImport` & `BankTransaction`):** Import von `CAMT.053` (XML) und Bank-CSV-Vorlagen. Automatische Matching-Engine (Rechnungsnummer im Verwendungszweck, IBAN, Name, exakter/teilweiser Betrag) + UI für manuelle Zuordnung (Split-Zahlung, Überzahlung/Guthaben, Rücklastschrift). Erfasste Rücklastschriftgebühren werden als offene Forderung zur Rechnung übernommen, in der Kontenansicht ausgewiesen und bei Mahnung sowie nächstem SEPA-Einzug berücksichtigt.
- **Mahnwesen (`DunningRun` & `DunningNotice`):**
  - Konfigurierbare Mahnstufen (Zahlungserinnerung, 1.–3. Mahnung) mit Kulanztagen, Mahngebühren, Verzugszinsen und Textvorlagen; Eskalationshinweis für Vorstand bei kündigungsrelevantem Zahlungsverzug.
- **DATEV-Export & Altdaten-Import:**
  - **DATEV EXTF-Export:** Buchungsstapel im offiziellen DATEV-Format (Soll/Haben, Konto, Gegenkonto, Belegdatum, Buchungstext, Belegfeld 1, KoSt/Sphäre) für den Steuerberater.
- **Import-Assistent:** Mehrstufiger CSV/XLSX-Importer (Spalten-Mapping, Vorschau, Fehlerprotokoll, Duplikatprüfung) für Mitglieder, Parzellen, Verträge, SEPA-Mandate und Anfangs-Zählerstände. XLSX: erstes Tabellenblatt, bis 5 MB Eingabedatei, maximal 5.000 Datenzeilen und 30 MB entpackter Inhalt.
- **GoBD-Compliance:**
- Keine physischen `DELETE`-Operationen auf gebuchten Belegen/Rechnungen (`is_locked = true`, `locked_at`, `hash_sha256` des PDFs). Der Buchungshash bindet Belegreferenz, Objektpfad und Datei-SHA-256 ein; Abrufe hochgeladener Belege prüfen den gespeicherten Datei-Hash.
  - Unveränderliches `AuditLog` für alle kritischen Aktionen (Stammdatenänderungen an Bankdaten, Rechnungsfreigaben, Stornos, Rollenänderungen, DSGVO-Anfragen).

### 3.7 Kommunikation, Dokumente & Vereinskalender
- **Dokumentenablage (`Document`):** Strukturierte Vereinsablage mit Zuordnung zu Mitglied, Parzelle oder Anlage, getrennten Berechtigungen für Vorstand und Verein sowie SHA-256-Prüfung beim Abruf. PDF, Bilder, Text und Office-Dateien bis 15 MB.
- **Vorlagen-Engine (`DocumentTemplate`):** HTML-Vorlageneditor mit typisierten Platzhaltern (`{{member.fullName}}`, `{{plot.number}}`, `{{invoice.totalFormatted}}`, `{{sepa.mandateRef}}` usw.) für Anschreiben, Einladungen und Vereinsinformationen.
- **Multi-Kanal-Versand (`CommunicationBatch` & `DispatchItem`):**
  - **E-Mail-Versand:** SMTP-Sofortversand mit bis zu fünf Dokumentanhängen (zusammen max. 20 MB), Personalisierung, Versand- und Fehlerprotokoll pro Empfänger. Ein Lauf ist auf 100 Empfänger begrenzt.
  - **Sammel-PDF / Post-Seriendruck:** Empfänger ohne E-Mail oder mit Präferenz `post` in einem sortierten A4-Sammel-PDF (Parzellennummer oder PLZ/Name) plus CSV-Adressetiketten.
- **Termine & Einsätze (`CalendarEvent`):** Gemeinsamer Vereinskalender für Vorstandssitzungen, Mitgliederversammlungen, Arbeitseinsätze, Ablesetermine und Vereinsfeste mit Teilnehmerlisten und iCal-Export.
- **DSGVO-Werkzeuge:** Personenbezogener ZIP-Export einschließlich zugeordneter Dokumente und Finanz-PDFs. Ehemalige Mitglieder lassen sich nach Prüfung auf offene Verträge, Rechnungen und SEPA-Mandate anonymisieren; gesetzlich aufzubewahrende Belege bleiben erhalten.

---

## 4. Kern-Datenmodell (Entity-Relationship-Übersicht)

```mermaid
erDiagram
    TENANT ||--o{ TENANT_MEMBERSHIP : has
    USER ||--o{ TENANT_MEMBERSHIP : belongs_to
    TENANT ||--o{ FACILITY : owns
    TENANT ||--o{ MEMBER : manages
    TENANT ||--o{ ACCOUNT : configures
    TENANT ||--o{ WORK_DUTY_POLICY : defines

    FACILITY ||--o{ PRICING_ZONE : contains
    FACILITY ||--o{ PLOT : contains
    FACILITY ||--o{ METER : has_main_or_common
    FACILITY ||--o{ WORK_EVENT : hosts

    PRICING_ZONE ||--o{ PLOT : prices
    PLOT ||--o{ LEASE : leased_by
    PLOT ||--o{ METER : has_plot_meter
    PLOT ||--o{ INSPECTION : inspected_in
    PLOT ||--o{ DEFECT : has
    PLOT ||--o{ VALUATION : valued_in

    LEASE ||--o{ LEASE_PARTY : involves
    MEMBER ||--o{ LEASE_PARTY : signs
    LEASE ||--o{ SECURITY_DEPOSIT : requires
    MEMBER ||--o{ SEPA_MANDATE : authorizes
    MEMBER ||--o{ WAITLIST_ENTRY : applies_via
    MEMBER ||--o{ WORK_LOG : performs
    WORK_EVENT ||--o{ WORK_LOG : tracks

    METER ||--o{ METER_READING : records
    TENANT ||--o{ BILLING_RUN : runs
    BILLING_RUN ||--o{ INVOICE : generates
    MEMBER ||--o{ INVOICE : billed_to
    INVOICE ||--o{ INVOICE_LINE : consists_of
    INVOICE ||--o{ DUNNING_NOTICE : triggers

    FINANCIAL_ACCOUNT ||--o{ LEDGER_TRANSACTION : holds
    LEDGER_TRANSACTION ||--o{ LEDGER_LINE : splits_into
    ACCOUNT ||--o{ LEDGER_LINE : categorizes
    BANK_TRANSACTION ||--o{ PAYMENT_ALLOCATION : matches
    INVOICE ||--o{ PAYMENT_ALLOCATION : settled_by
```

### Wichtige Datenmodell-Prinzipien für PostgreSQL
1. **Geldbeträge & Mengen:** Ausschließlich `NUMERIC(12, 2)` für Euro-Beträge, `NUMERIC(12, 4)` für Einzelpreise/m²-Sätze/Zählerstände — niemals `FLOAT`/`REAL`.
2. **Mandanten-Isolation:** Jede fachliche Tabelle trägt `tenant_id UUID NOT NULL REFERENCES tenants(id)` als führenden Bestandteil zusammengesetzter Indizes (`(tenant_id, id)` bzw. `(tenant_id, created_at)`).
3. **Zeitliche Gültigkeit (SCD Type 2 / Historie):** Preise (`PricingZone`, `FeeRule`), Verträge (`Lease`), Zähler (`Meter`) und Rollen (`TenantMembership`) arbeiten mit `valid_from` / `valid_to`, sodass rückwirkende Abrechnungen und Prüfungen exakt reproduzierbar bleiben.
4. **GoBD-Unveränderlichkeit:** Tabellen `invoices`, `invoice_lines`, `ledger_transactions`, `ledger_lines`, `donation_receipts` und `audit_logs` verhindern per App-Logik und DB-Trigger `UPDATE`/`DELETE` auf festgeschriebenen Zeilen.

---

## 5. Vorgeschlagener Umsetzungsfahrplan (nach Fachkonzept-Abnahme)

1. **Phase 1 – Fundament, Mandanten & Auth:**
   - Projekt-Setup (Next.js, PostgreSQL, Drizzle, Docker Compose, S3/MinIO, Job-Queue).
   - Multi-Tenant-Core, Super-Admin-Cockpit (Trial + Freischaltung), RBAC-Permissions, Vereins-Branding, `AuditLog`.
2. **Phase 2 – Anlagen, Parzellen, Mitglieder & Verträge:**
   - Anlagen, Zonen, Parzellen, interaktiver Lageplan-Editor.
   - Mitgliederverwaltung, Unterpachtverträge (`LeaseParty`), Kautionen, Warteliste, CSV/Excel-Import-Assistent.
3. **Phase 3 – Operative Fachrollen (Zähler, Arbeitseinsätze, Begehung, Wechsel):**
   - Zählerhierarchie, Zählerwechsel, mobile Ablese-Ansicht, Schwundberechnung.
   - Arbeitseinsätze, Befreiungen, mobile Anwesenheitsliste.
   - Begehungsprotokolle mit Foto-Upload, Wertermittlung & Pächterwechsel-Workflow.
4. **Phase 4 – Finanz-Engine, SKR42/49, SEPA & GoBD:**
   - Kontenplan (SKR42/49), 4 Sphären, EÜR/Kassenbuch, Spendenbescheinigungen.
   - Abrechnungslauf (Jahresabrechnung + Einzelrechnungen), GoBD-Festschreibung, Mahnwesen.
   - SEPA-XML (`pain.008`), Bank-Import (`CAMT.053`/CSV) & Zahlungsabgleich, DATEV-Export.
5. **Phase 5 – Dokumente, Kommunikation & Feinschliff:**
   - Vorlagen-Editor mit Platzhaltern, DMS, Vereinskalender.
   - E-Mail-Massenversand & DIN-5008-Sammel-PDF (inkl. Etiketten).
   - DSGVO-Export/Anonymisierung, End-to-End-Tests & Lasttests.
6. **Phase 6 – Mitgliederportal (Self-Service, Ausbau laut Abschnitt 2.1):**
   - Einladung mit Rolle `member_portal`; das Konto wird nur an ein vorab angelegtes Mitglied mit gleicher E-Mail gebunden.
   - Eigene Kontaktdaten und Versandpräferenz pflegen (E-Mail-Login bleibt unveränderlich).
   - Eigene Verträge (nur Vertragspartner), Rechnungen mit Gutschriften, Spendenbelege und freigegebene Vereinsdokumente als PDF-Abruf.
   - Zählerstand zu eigenen aktiven Parzellen melden, optional mit Foto; Foto nur über die berechtigte Route abrufbar.
   - Alle Zugriffe sind auf das Mitglied und seine aktiven Parzellen beschränkt; Entwürfe und fremde Daten sind nicht sichtbar.
