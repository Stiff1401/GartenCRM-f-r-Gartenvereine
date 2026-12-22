# GartenCRM – Verwaltung für Kleingarten- & Gartenvereine

Multi-Tenant SaaS-Anwendung auf Basis von **Next.js 16 (App Router, TypeScript)**, **PostgreSQL + Drizzle ORM**, **Redis**, **MinIO/S3** und **Docker**.

- Fachkonzept & Gesamtarchitektur: [docs/FACHKONZEPT.md](./docs/FACHKONZEPT.md)
- Selbst betreiben (Voraussetzungen, Installation, Backups, Sicherheit): [docs/SELBSTHOSTING.md](./docs/SELBSTHOSTING.md)

## Lokales Setup (Phase 1)

### 1. Infrastruktur starten (PostgreSQL, Redis, S3 / RustFS)
Voraussetzung: Docker & Docker Compose (alternativ lokale PostgreSQL-Instanz auf Port `5432`).

```bash
cp .env.example .env
docker compose up -d postgres redis s3
```

### 2. Abhängigkeiten, Datenbank-Migration & Seed
```bash
npm install
npm run db:migrate
npm run db:seed
```

### 3. Entwicklungsserver starten
```bash
npm run dev
```

Die Anwendung läuft anschließend unter `http://localhost:3000`.

### Demo-Zugänge (nach `npm run db:seed`)
- **Plattform-Betreiber (`/admin`):** `admin@garten-crm.local` / `Admin1234!`
- **Vorstand (KGV Sonnenblick):** `vorstand@sonnenblick.de` / `Demo1234!`
- **Kassenwart (KGV Sonnenblick):** `kasse@sonnenblick.de` / `Demo1234!`
- **Wasserwart (KGV Sonnenblick):** `wasserwart@sonnenblick.de` / `Demo1234!`
- **Fachberaterin (KGV Sonnenblick):** `fachberater@sonnenblick.de` / `Demo1234!`

## Qualitätsprüfungen
```bash
npm run typecheck
npm run lint
npm run build
```

Nach dem Build kann mit `npm run start` in einem zweiten Terminal die Anwendung gestartet und mit `npm run phase5:verify` ein Routen- und Parallelzugriff-Smoketest ausgeführt werden. Die Zieladresse lässt sich über `PHASE5_BASE_URL` setzen.

## Mitgliederportal (Phase 6)
Vorstand lädt Mitglieder unter **Team** mit der Rolle *Mitgliederportal* ein (Mitglied muss vorher mit gleicher E-Mail angelegt sein). Das Portal ist unter `/app/portal` erreichbar und zeigt Verträge, Rechnungen, Gutschriften, Spendenbelege, Dokumente und das Melden von Zählerständen.

Hinweis Datenbank: Die Migration `0019_member_portal_role` ergänzt die Rolle `member_portal` in der DB-Enum. Die Snapshot-Kette endet bei `0011`; `drizzle-kit generate` ist deshalb ohne Nachpflege der Snapshots nicht sicher verwendbar.

## Lizenz
Dieses Projekt steht unter der [MIT-Lizenz](./LICENSE).
