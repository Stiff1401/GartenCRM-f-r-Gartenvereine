import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Calculator,
  Droplets,
  FileText,
  Hammer,
  MapPinned,
  ShieldCheck,
  Sprout,
} from "lucide-react";

const MODULES = [
  {
    icon: MapPinned,
    title: "Anlagen, Parzellen & Lageplan",
    description:
      "Mehrere Anlagen je Verein, Pachtzonen nach €/m², klickbarer Lageplan, Begehungs- & Mängelprotokolle.",
  },
  {
    icon: Building2,
    title: "Mitglieder, Verträge & Wechsel",
    description:
      "Gemeinsame Pächter, passive Mitglieder, Kautionen, Warteliste, BKleingG-Fristen und Wertermittlung.",
  },
  {
    icon: Droplets,
    title: "Zähler, Ablesung & Schwund",
    description:
      "Haupt-, Gemeinschafts- und Parzellenzähler, Zählerwechsel-Historie, mobile Ablesung & Differenzumlage.",
  },
  {
    icon: Hammer,
    title: "Arbeitsstunden & Einsätze",
    description:
      "Konfigurierbares Soll, Alters-/Amtsbefreiung, mobile Abhaken-Liste und automatisches Ersatzgeld.",
  },
  {
    icon: Calculator,
    title: "SKR42/49, EÜR & SEPA",
    description:
      "4 steuerliche Sphären, Spendenbescheinigungen, SEPA-XML (pain.008), CAMT.053-Abgleich, DATEV & GoBD.",
  },
  {
    icon: FileText,
    title: "Dokumente & Sammel-PDF",
    description:
      "Vorlagen mit Platzhaltern, E-Mail-Versand und DIN-5008-Seriendruck sortiert nach Parzelle oder PLZ.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-slate-50">
      <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <Sprout className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              GartenCRM
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Anmelden
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-800"
            >
              30 Tage testen
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            Multi-Tenant SaaS • SKR42 / SKR49 • GoBD- & DSGVO-konform
          </div>
          <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Die komplette Verwaltung für Kleingarten- & Gartenvereine
          </h1>
          <p className="mt-5 text-lg text-slate-600">
            Von der Parzellenverwaltung über Wasser- und Stromablesung bis zur
            SKR42/49-Buchhaltung, SEPA-Lastschrift und DIN-5008-Jahresabrechnung –
            mit strikter Rollentrennung für Vorstand und Fachobleute.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
            >
              Verein 30 Tage kostenlos testen
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
            >
              Zum Vereins-Login
            </Link>
          </div>
        </div>

        <section className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-emerald-200 hover:shadow-sm"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-slate-900">
                  {mod.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {mod.description}
                </p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
