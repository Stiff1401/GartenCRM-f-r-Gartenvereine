# Selbst betreiben (Self-Hosting)

Diese Anleitung ist für Vereinsvorstände oder ehrenamtliche Admins gedacht, die GartenCRM auf einem eigenen Server betreiben möchten. Sie beschreibt Voraussetzungen, die Installation mit Docker Compose (empfohlen) und die Installation ohne Docker, Konfiguration, Backups, Updates und bekannte Lücken.

> **Wichtig vor dem produktiven Einsatz:** Lies Abschnitt 8 (Sicherheits-Checkliste) und Abschnitt 10 (Bekannte Lücken).

---

## 1. Überblick: Was läuft am Ende?

| Dienst | Zweck | Pflicht? |
|---|---|---|
| **App** (Next.js 16, Node.js 22) | Weboberfläche und Programmlogik, Port 3000 | ja |
| **PostgreSQL 17** | Alle Daten (Mitglieder, Verträge, Buchungen, Rechnungen …) | ja |
| **S3-kompatibler Speicher** (z. B. RustFS, MinIO) | Dokumente, Belege, Rechnungs-PDFs, Zählerfotos | ja |
| **Redis 7** | Wird aktuell nur für die Statusprüfung (`/api/health`) genutzt | empfohlen, aber nicht funktional nötig |
| **SMTP-Server** | E-Mail-Versand (Sammelversand, Mahnungen) | nur wenn E-Mail genutzt wird; pro Verein in den Einstellungen |

Die App ist mandantenfähig: Ein Server kann mehrere Vereine verwalten, die Daten sind je Verein getrennt.

---

## 2. Voraussetzungen

### Hardware (Richtwerte für einen Verein mit bis zu ca. 150 Parzellen)
- 2 vCPU, 4 GB RAM, 40 GB Speicher (plus Platz für Belege und Fotos)
- Ein Linux-Server (z. B. Ubuntu 24.04 LTS) mit fester IP-Adresse

### Software
- **Docker** und **Docker Compose** (Version 2) – für den empfohlenen Weg
- Alternativ: **Node.js 22**, **npm**, **PostgreSQL 17**, ein **S3-kompatibler Speicher**, optional **Redis 7**
- **Git**, um das Projekt zu holen

### Netzwerk und Domain
- Eine Domain oder Subdomain, z. B. `crm.mein-verein.de`, die auf den Server zeigt
- Ein Reverse-Proxy mit **HTTPS** (z. B. Nginx Proxy Manager, Caddy oder Traefik) – Login-Daten und Dokumente dürfen nicht unverschlüsselt übertragen werden
- Offene Ports nach außen: nur **80** und **443** (für den Proxy). Die Ports für Datenbank und Speicher sollten **nicht** öffentlich erreichbar sein (siehe Abschnitt 8).

### Optional
- Ein **SMTP-Zugang** (Mailserver des Vereins oder Dienstleister), wenn E-Mails versendet werden sollen
- Ein **DATEV-Konto** bzw. Steuerberater für den DATEV-Export (Berater- und Mandantennummer)

---

## 3. Variante A: Installation mit Docker Compose (empfohlen)

### Schritt 1: Projekt holen
```bash
git clone <URL-DES-REPOSITORYS> garten-crm
cd garten-crm
```

### Schritt 2: Konfiguration anlegen
```bash
cp .env.example .env
```

Öffne `.env` und setze mindestens die Werte aus Abschnitt 5 neu. **Die Beispielwerte sind öffentlich bekannt und dürfen im Produktivbetrieb nicht verwendet werden.**

Schlüssel erzeugen (64 Hex-Zeichen für `ENCRYPTION_KEY`):
```bash
openssl rand -hex 32
```

### Schritt 3: Dienste starten
Die Datenbank, Redis und den Speicher starten:
```bash
docker compose up -d postgres redis s3
```

Warten, bis Postgres gesund ist:
```bash
docker compose ps
```
`postgres` muss den Status `healthy` haben.

### Schritt 4: Datenbankschema anlegen
Die Migrationen laufen **nicht** im Container, sondern vom Host aus. Dafür braucht der Host Node.js 22:
```bash
npm ci
DATABASE_URL="postgresql://<POSTGRES_USER>:<POSTGRES_PASSWORD>@localhost:5432/<POSTGRES_DB>" npm run db:migrate
```
Ersetze die Platzhalter durch deine Werte aus der `.env`. Der Befehl ist idempotent: Bereits angewendete Migrationen werden übersprungen.

### Schritt 5: App bauen und starten
```bash
docker compose --profile full up -d --build
```
Die App läuft danach unter `http://<server>:3000`.

### Schritt 6: Reverse-Proxy und HTTPS einrichten
Richte deinen Proxy so ein, dass `https://crm.mein-verein.de` auf `http://localhost:3000` weiterleitet. Setze in der `.env` anschließend `NEXT_PUBLIC_APP_URL=https://crm.mein-verein.de` und baue die App neu (`docker compose --profile full up -d --build`). Der Wert wird unter anderem für Einladungslinks verwendet.

### Schritt 7: Ersten Administrator anlegen
Siehe Abschnitt 6 (Erster Administrator).

### Schritt 8: Funktion prüfen
- `https://crm.mein-verein.de/api/health` sollte `status: ok` liefern.
- Anmeldung im Browser, Verein anlegen, eine Parzelle anlegen, ein Dokument hochladen.

---

## 4. Variante B: Installation ohne Docker

1. **Node.js 22** und **npm** installieren.
2. **PostgreSQL 17** installieren und eine Datenbank plus Benutzer anlegen.
3. Einen **S3-kompatiblen Speicher** bereitstellen (z. B. RustFS oder MinIO) mit Zugangsschlüssel. Der Bucket wird beim ersten Start automatisch angelegt.
4. Optional **Redis 7** installieren.
5. Projekt holen, Abhängigkeiten installieren und Konfiguration setzen:
   ```bash
   git clone <URL-DES-REPOSITORYS> garten-crm && cd garten-crm
   npm ci
   cp .env.example .env   # Werte anpassen (Abschnitt 5)
   ```
6. Migrationen ausführen:
   ```bash
   npm run db:migrate
   ```
7. Produktionsbuild erstellen und starten:
   ```bash
   npm run build
   npm run start
   ```
   Die App läuft auf Port 3000. Für den Dauerbetrieb einen Prozessmanager wie **systemd** oder **pm2** verwenden.

---

## 5. Konfiguration (Umgebungsvariablen)

| Variable | Bedeutung | Beispiel / Hinweis |
|---|---|---|
| `DATABASE_URL` | Verbindung zur Datenbank | `postgresql://garten:PASSWORT@postgres:5432/garten_crm` (Docker) |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | Zugang für den Postgres-Container. `POSTGRES_PASSWORD` ist **Pflicht**. | Passwort selbst wählen |
| `REDIS_URL` | Redis-Verbindung (nur Statusprüfung) | `redis://redis:6379` |
| `S3_ENDPOINT` | Adresse des S3-Speichers | `http://s3:9000` (Docker) |
| `S3_REGION` | Region (bei MinIO/RustFS frei wählbar) | `us-east-1` |
| `S3_BUCKET` | Name des Buckets, wird automatisch angelegt | `garten-crm` |
| `S3_ACCESS_KEY` / `S3_SECRET_KEY` | Zugangsdaten für den Speicher, **Pflicht** | selbst wählen, lang und zufällig |
| `ENCRYPTION_KEY` | **Pflicht**, 64 Hex-Zeichen (32 Byte). Verschlüsselt IBANs von SEPA-Mandaten und SMTP-Passwörter. Es gibt keinen Standardwert. | `openssl rand -hex 32`, **sicher aufbewahren** (siehe Abschnitt 8) |
| `NEXT_PUBLIC_APP_URL` | Öffentliche Adresse der App, z. B. für Einladungslinks | `https://crm.mein-verein.de` |
| `NODE_ENV` | `production` im Produktivbetrieb | wird von Docker gesetzt |

Hinweis: Docker Compose liest die `.env` im Projektordner automatisch. Fehlt eine Pflichtvariable, bricht `docker compose` mit einer Meldung ab.

Die Dienste Postgres, Redis, Speicher und App sind nur auf `127.0.0.1` gebunden. Von außen erreichbar ist nur der Reverse-Proxy.

---

## 6. Erster Administrator

Den ersten Plattform-Administrator legst du mit einem Befehl an. Er läuft auf dem Host, mit derselben `.env` wie die App:

```bash
ADMIN_EMAIL=admin@mein-verein.de ADMIN_NAME="Vorname Nachname" ADMIN_PASSWORD="mindestens-12-zeichen" npm run admin:create
```

- Das Passwort muss mindestens 12 Zeichen haben.
- Existiert die Adresse bereits, bricht der Befehl ab, ohne etwas zu ändern.
- Das Passwort nach dem Befehl aus der Shell-Historie entfernen (`history -c` bzw. Eintrag löschen).

**Demo-Daten:** `npm run db:seed` legt den Verein „KGV Sonnenblick“ mit Demo-Benutzern und Passwort `Demo1234!` an. Im Produktivbetrieb bricht das Skript ab, außer du setzt bewusst `ALLOW_DEMO_SEED=true`. Auf einer Produktivinstallation nicht verwenden.

Vereine melden sich über **Registrierung** (30-Tage-Testphase) an oder werden über Einladungslinks aus dem Bereich **Team** eingeladen.

---

## 7. Betrieb: Backups und Updates

### Backups (täglich, Mindestempfehlung)
1. **Datenbank:**
   ```bash
   docker compose exec -T postgres pg_dump -U garten garten_crm | gzip > backup-$(date +%F).sql.gz
   ```
2. **Speicher (Dokumente, Belege, Fotos):** Den Datenordner bzw. Bucket des S3-Speichers sichern (bei RustFS/MinIO z. B. über `mc mirror` oder das Volume `s3data`).
3. **`ENCRYPTION_KEY`** separat und sicher verwahren (z. B. Passwortmanager). Ohne diesen Schlüssel sind IBANs und SMTP-Passwörter in den Backups nicht mehr lesbar.
4. Backups an einem zweiten Ort speichern und regelmäßig eine Wiederherstellung testen.

### Updates
1. Vorher Backup erstellen (siehe oben).
2. Neuen Code holen: `git pull`.
3. Abhängigkeiten und Migrationen aktualisieren:
   ```bash
   npm ci
   DATABASE_URL="..." npm run db:migrate
   ```
4. App neu bauen und starten: `docker compose --profile full up -d --build`.
5. `/api/health` prüfen.

Migrationen sind nur vorwärts gedacht. Bei Problemen zuerst das Backup einspielen.

---

## 8. Sicherheits-Checkliste

- [ ] `POSTGRES_PASSWORD`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` durch eigene, lange Werte ersetzt
- [ ] `POSTGRES_PASSWORD`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `ENCRYPTION_KEY` selbst gesetzt (keine Standardwerte mehr)
- [ ] `ENCRYPTION_KEY` neu erzeugt und sicher verwahrt. **Achtung:** Ein späterer Wechsel macht bereits gespeicherte IBANs und SMTP-Passwörter unlesbar.
- [ ] HTTPS über einen Reverse-Proxy aktiv, `NEXT_PUBLIC_APP_URL` passt
- [ ] Ports **5432**, **6379**, **9000/9001** und **3000** sind nur lokal gebunden (Standard der `docker-compose.yml`). Der Proxy läuft auf demselben Host. Läuft er woanders, Bindung und Firewall anpassen.
- [ ] Keine Demo-Daten im Produktivbetrieb (`db:seed` nicht ausgeführt)
- [ ] Server-Firewall aktiv (nur 22, 80, 443 offen), Systemupdates aktiviert
- [ ] Backups laufen und wurden einmal wiederhergestellt
- [ ] Zugriff auf `.env` nur für den Administrator (`chmod 600 .env`)
- [ ] Rollen sparsam vergeben: Vorstand/Vereins-Admin nur für wenige Personen

---

## 9. Problembehebung

| Problem | Ursache und Lösung |
|---|---|
| App startet, zeigt aber Fehler zur Datenbank | `DATABASE_URL` prüfen; Migrationen ausgeführt? (`npm run db:migrate`) |
| `/api/health` meldet `degraded` | Datenbank nicht erreichbar; `docker compose ps` und Logs prüfen |
| Dokumente lassen sich nicht hochladen | S3-Zugang (`S3_ENDPOINT`, Schlüssel) prüfen; `s3`-Container läuft? |
| E-Mail-Versand schlägt fehl | SMTP-Daten in den Vereinseinstellungen prüfen; Port 587 mit STARTTLS oder Port 465 |
| Login funktioniert nicht hinter dem Proxy | `NEXT_PUBLIC_APP_URL` auf die öffentliche HTTPS-Adresse setzen und neu bauen |
| Entschlüsselung schlägt fehl (IBAN, SMTP) | `ENCRYPTION_KEY` wurde geändert oder falsch gesetzt; mit dem ursprünglichen Schlüssel neu starten |
| Container startet nicht nach Update | Logs prüfen (`docker compose logs app`); bei Migrationsfehler Backup einspielen |

Logs ansehen:
```bash
docker compose logs -f app
docker compose logs -f postgres
```

---

## 10. Stand der Sicherheits- und Betriebsthemen

Erledigt:
- **Kein Standard-Verschlüsselungsschlüssel mehr.** Ohne `ENCRYPTION_KEY` startet die App keine Verschlüsselung. Der Build läuft trotzdem ohne Laufzeitvariablen.
- **Keine Standardpasswörter mehr.** `POSTGRES_PASSWORD`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` und `ENCRYPTION_KEY` sind Pflicht. `DATABASE_URL` ohne Standard.
- **`SESSION_SECRET` entfernt**, da nicht verwendet.
- **Erster Administrator** per `npm run admin:create`. Das Demo-Seed ist im Produktivbetrieb gesperrt.
- Dienste sind nur lokal gebunden (`127.0.0.1`).

Noch offen:
1. **Redis** wird nur für die Statusprüfung verwendet, nicht funktional.
2. **Migrationen** laufen nicht im Container, sondern vom Host (siehe Abschnitt 3).
3. **Lizenz:** MIT (Datei `LICENSE` im Repository). Der Rechteinhaber im Lizenztext ist „GartenCRM-Mitwirkende“ und sollte vor der Veröffentlichung angepasst werden.
4. **Release-Versionen**: Es gibt noch keine Git-Tags, damit Betreiber gezielt aktualisieren können.

---

## 11. Weiterführende Dokumentation

- Fachkonzept und Architektur: [FACHKONZEPT.md](./FACHKONZEPT.md)
- Anleitungen für Vereinsmitglieder und Vorstand (in der App unter **Anleitungen**): Ordner [`doku/`](../doku/README.md)
