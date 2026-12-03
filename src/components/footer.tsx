import Link from "next/link";
import { DoshiMark } from "./logo";
import { SITE, advisorMailto } from "@/lib/site";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-doshi-100 bg-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-base font-black text-doshi-900"><DoshiMark className="h-8 w-8" /> {SITE.name}</div>
          <p className="text-gray-500">Mugs, camisetas, pines, stickers y más del mundo Doshi.</p>
          <p className="text-gray-500">📍 {SITE.country}</p>
        </div>

        <div>
          <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-doshi-700">Ayuda</h3>
          <ul className="space-y-2">
            <li><Link href="/ayuda#preguntas" className="text-gray-600 hover:text-doshi-700">❓ Preguntas frecuentes</Link></li>
            <li><Link href="/ayuda#asesor" className="text-gray-600 hover:text-doshi-700">💬 Ayuda con un asesor</Link></li>
            <li><Link href="/terminos" className="text-gray-600 hover:text-doshi-700">Términos y condiciones</Link></li>
            <li><Link href="/privacidad" className="text-gray-600 hover:text-doshi-700">Política de datos personales</Link></li>
            <li><a href={`mailto:${SITE.supportEmail}`} className="break-all text-gray-600 hover:text-doshi-700">✉️ {SITE.supportEmail}</a></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-doshi-700">Pagos seguros con Wompi</h3>
          <div className="flex flex-wrap gap-1.5 font-semibold">
            <span className="badge bg-doshi-100 text-doshi-800">PSE</span>
            <span className="badge bg-blue-100 text-blue-800">VISA</span>
            <span className="badge bg-orange-100 text-orange-800">Mastercard</span>
            <span className="badge bg-pink-100 text-pink-800">Nequi</span>
          </div>
          <a href={advisorMailto()} className="btn-secondary mt-4">Escribir a un asesor</a>
        </div>
      </div>
      <div className="border-t border-doshi-100 py-4 text-center text-xs text-gray-500">
        © {new Date().getFullYear()} {SITE.name} · {SITE.country} · <Link href="/terminos" className="hover:text-doshi-700">Términos</Link> · <Link href="/privacidad" className="hover:text-doshi-700">Privacidad</Link>
      </div>
    </footer>
  );
}
