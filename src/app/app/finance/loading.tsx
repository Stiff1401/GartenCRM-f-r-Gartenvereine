export default function FinanceLoading() {
  return <div className="mx-auto max-w-6xl animate-pulse space-y-5 p-6" aria-label="Finanzansicht wird geladen"><div className="h-8 w-64 rounded bg-slate-200"/><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[1,2,3,4].map(item=><div key={item} className="h-28 rounded-xl border bg-white"/>)}</div><div className="h-72 rounded-xl border bg-white"/></div>;
}
