import Link from "next/link";

/**
 * Autorizaciones obligatorias al crear la cuenta (o al comprar si aún no las dio).
 * Van sin marcar: el usuario debe aceptarlas de forma expresa (Ley 1581 de 2012).
 */
export function ConsentFields({ marketing = true, context = "crear tu cuenta" }: { marketing?: boolean; context?: string }) {
  const box = "mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-doshi-600";
  const link = "font-bold text-doshi-700 underline underline-offset-2 dark:text-doshi-300";
  return (
    <fieldset className="space-y-3 rounded-2xl border border-doshi-200 bg-doshi-50/60 p-4 dark:border-[#463a66] dark:bg-[#211936]">
      <legend className="rounded-md px-1.5 text-sm font-black text-doshi-900 dark:bg-[#18122a] dark:text-doshi-200">Autorizaciones</legend>
      <p className="text-xs leading-relaxed text-gray-600 dark:text-gray-300 [&_b]:dark:text-white">
        Usaremos tu nombre, documento, teléfono, correo y dirección para crear tu cuenta, procesar tus pagos y <b>entregar tus pedidos</b> a través de la transportadora.
        Puedes consultar, corregir o pedir que borremos tus datos cuando quieras.
      </p>
      <label className="flex cursor-pointer items-start gap-3 text-sm text-gray-800 dark:text-gray-100">
        <input type="checkbox" name="acceptTerms" required className={box} />
        <span>He leído y acepto los <Link href="/terminos" target="_blank" className={link}>Términos y condiciones</Link>. <span className="text-red-600 dark:text-red-400">*</span></span>
      </label>
      <label className="flex cursor-pointer items-start gap-3 text-sm text-gray-800 dark:text-gray-100">
        <input type="checkbox" name="acceptPrivacy" required className={box} />
        <span>Autorizo de forma previa, expresa e informada el tratamiento de mis datos personales según la <Link href="/privacidad" target="_blank" className={link}>Política de tratamiento de datos</Link>, incluido compartirlos con la pasarela de pago y la transportadora para hacer mis envíos. <span className="text-red-600 dark:text-red-400">*</span></span>
      </label>
      {marketing && (
        <label className="flex cursor-pointer items-start gap-3 text-sm text-gray-600 dark:text-gray-300">
          <input type="checkbox" name="marketing" className={box} />
          <span>Quiero recibir promociones, cupones y novedades de Doshi (opcional).</span>
        </label>
      )}
      <p className="text-[11px] text-gray-500 dark:text-gray-400"><span className="text-red-600 dark:text-red-400">*</span> Obligatorio para {context}.</p>
    </fieldset>
  );
}
