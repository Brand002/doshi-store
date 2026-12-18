import Link from "next/link";
import { Logo } from "./logo";
import { getBrandState } from "@/lib/brand";
import { wompiOffered } from "@/lib/transfer";
import { SITE } from "@/lib/site";
import { OpenChatButton, OpenChatLink } from "./open-chat-button";

export async function Footer() {
  const { texts } = (await getBrandState()).appearance;
  const wompi = await wompiOffered();
  return (
    <footer className="mt-16 border-t border-doshi-100 bg-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-2">
          <Logo place="footer" />
          {texts.footerText && <p className="whitespace-pre-line text-gray-500">{texts.footerText}</p>}
          <p className="text-gray-500">📍 {SITE.country}</p>
        </div>

        <div>
          <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-doshi-700">Ayuda</h3>
          <ul className="space-y-2">
            <li><Link href="/comunidad" className="text-gray-600 hover:text-doshi-700">🐾 Chat de los doshis</Link></li>
            <li><Link href="/ayuda#preguntas" className="text-gray-600 hover:text-doshi-700">❓ Preguntas frecuentes</Link></li>
            <li><Link href="/ayuda#asesor" className="text-gray-600 hover:text-doshi-700">💬 Ayuda con un asesor</Link></li>
            <li><Link href="/terminos" className="text-gray-600 hover:text-doshi-700">Términos y condiciones</Link></li>
            <li><Link href="/privacidad" className="text-gray-600 hover:text-doshi-700">Política de datos personales</Link></li>
            <li><OpenChatLink className="text-left text-gray-600 hover:text-doshi-700">💬 Chat de atención</OpenChatLink></li>
          </ul>
        </div>

        <div>
          {wompi ? (
            <>
              <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-doshi-700">Pagos seguros con Wompi</h3>
              <div className="flex flex-wrap gap-1.5 font-semibold">
                <span className="badge bg-doshi-100 text-doshi-800">PSE</span>
                <span className="badge bg-blue-100 text-blue-800">VISA</span>
                <span className="badge bg-orange-100 text-orange-800">Mastercard</span>
                <span className="badge bg-pink-100 text-pink-800">Nequi</span>
              </div>
            </>
          ) : (
            <>
              <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-doshi-700">Pagos por transferencia</h3>
              <div className="flex flex-wrap gap-1.5 font-semibold">
                <span className="badge bg-doshi-100 text-doshi-800">Bre-B</span>
                <span className="badge bg-pink-100 text-pink-800">Nequi</span>
                <span className="badge bg-yellow-100 text-yellow-800">Bancolombia</span>
                <span className="badge bg-sky-100 text-sky-800">Todos los bancos</span>
              </div>
            </>
          )}
          <OpenChatButton className="btn-secondary mt-4">💬 Hablar con un asesor</OpenChatButton>
        </div>
      </div>
      <div className="border-t border-doshi-100 py-4 text-center text-xs text-gray-500">
        © {new Date().getFullYear()} {SITE.name} · {SITE.country} · <Link href="/terminos" className="hover:text-doshi-700">Términos</Link> · <Link href="/privacidad" className="hover:text-doshi-700">Privacidad</Link>
      </div>
    </footer>
  );
}
