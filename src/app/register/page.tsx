import Link from "next/link";
import { Sprout } from "lucide-react";
import { RegisterTrialForm } from "@/components/auth-forms";

export default function RegisterPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-xl">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <Sprout className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold text-slate-900">GartenCRM</span>
          </Link>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            Gartenverein registrieren (30 Tage Testphase)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Sofort startklar mit eigenem Mandantenbereich. Die dauerhafte
            Freischaltung erfolgt im Anschluss durch den Plattform-Betreiber.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <RegisterTrialForm />
        </div>
      </div>
    </div>
  );
}
