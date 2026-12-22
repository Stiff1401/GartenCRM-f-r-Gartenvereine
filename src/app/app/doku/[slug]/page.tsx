export const instant = false;
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentAuth } from "@/lib/auth";
import { renderDokuMarkdown, readDokuMarkdown } from "@/lib/doku";
import { DokuContent } from "@/components/doku-content";

async function DokuPageContent({ params }: { params: Promise<{ slug: string }> }) {
  const auth = await getCurrentAuth();
  if (!auth) notFound();
  const { slug } = await params;
  if (slug === "README") notFound();
  const markdown = await readDokuMarkdown(slug);
  if (!markdown) notFound();
  return (
    <div className="space-y-4">
      <Link href="/app/doku" className="text-sm font-medium text-emerald-800 underline">
        ← Zur Übersicht aller Anleitungen
      </Link>
      <DokuContent html={renderDokuMarkdown(markdown)} />
    </div>
  );
}

export default function DokuPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<div className="py-8 text-center text-sm text-slate-500">Anleitung wird geladen…</div>}>
      <DokuPageContent params={params} />
    </Suspense>
  );
}
