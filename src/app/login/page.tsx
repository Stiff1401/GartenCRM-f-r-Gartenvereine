import Link from "next/link";
import { Sprout } from "lucide-react";
import { LoginForm } from "@/components/auth-forms";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <Sprout className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold text-slate-900">GartenCRM</span>
          </Link>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            Im Vereinsbereich anmelden
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Melde dich mit deinem Vorstands- oder Fachrollen-Konto an.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <LoginForm />
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-white/80 p-4 text-xs text-slate-600">
          <p className="font-semibold text-slate-700">
            Lokale Demo-Zugänge (nach <code>npm run db:seed</code>):
          </p>
          <ul className="mt-1.5 space-y-1 font-mono">
            <li>Super-Admin: admin@garten-crm.local / Admin1234!</li>
            <li>Vorstand: vorstand@sonnenblick.de / Demo1234!</li>
            <li>Kassenwart: kasse@sonnenblick.de / Demo1234!</li>
            <li>Wasserwart: wasserwart@sonnenblick.de / Demo1234!</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
