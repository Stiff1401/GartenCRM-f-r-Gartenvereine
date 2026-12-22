export const instant = false;
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getCurrentAuth } from "@/lib/auth";
import { renderDokuMarkdown, readDokuIndex } from "@/lib/doku";
import { DokuContent } from "@/components/doku-content";

async function DokuIndexContent() {
  const auth = await getCurrentAuth();
  if (!auth) notFound();
  const markdown = await readDokuIndex();
  if (!markdown) notFound();
  return <DokuContent html={renderDokuMarkdown(markdown)} />;
}

export default function DokuIndexPage() {
  return (
    <Suspense fallback={<div className="py-8 text-center text-sm text-slate-500">Anleitungen werden geladen…</div>}>
      <DokuIndexContent />
    </Suspense>
  );
}
