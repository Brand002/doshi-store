import Link from "next/link";
import { LEGAL_DATE } from "@/lib/site";

/** Plantilla de los documentos legales (Términos y Política de datos) */
export function LegalDoc({ title, intro, sections, other }: { title: string; intro: React.ReactNode; sections: { id: string; t: string; c: React.ReactNode }[]; other: { href: string; label: string } }) {
  return (
    <article className="mx-auto max-w-3xl">
      <header className="mb-6">
        <h1 className="text-3xl font-black text-doshi-950">{title}</h1>
        <p className="mt-1 text-sm text-gray-500">Última actualización: {LEGAL_DATE}</p>
        <div className="mt-4 text-gray-700">{intro}</div>
      </header>
      <nav className="card mb-6 p-5">
        <p className="mb-2 text-xs font-black uppercase tracking-wider text-doshi-700">Contenido</p>
        <ol className="grid list-decimal gap-1 pl-5 text-sm sm:grid-cols-2">
          {sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="text-doshi-700 hover:underline">{s.t}</a></li>)}
        </ol>
      </nav>
      <div className="card divide-y divide-doshi-100">
        {sections.map((s, i) => (
          <section key={s.id} id={s.id} className="scroll-mt-28 p-6">
            <h2 className="mb-2 text-lg font-black text-doshi-900">{i + 1}. {s.t}</h2>
            <div className="space-y-2 text-sm leading-relaxed text-gray-700 [&_li]:ml-5 [&_li]:list-disc [&_b]:text-gray-900">{s.c}</div>
          </section>
        ))}
      </div>
      <p className="mt-6 text-center text-sm text-gray-500">Lee también: <Link href={other.href} className="font-bold text-doshi-700">{other.label}</Link></p>
    </article>
  );
}
