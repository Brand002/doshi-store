"use client";
import { useEffect, useId, useMemo, useState } from "react";
import { daneCode, daneData, matchDepartment } from "@/lib/dane";

type U = Partial<{ name: string | null; phone: string | null; documentType: string | null; documentNumber: string | null; address: string | null; city: string | null; department: string | null; country: string | null; postalCode: string | null }>;
export type Dest = { country: string; department: string; city: string; address: string; valid: boolean };

/** Datos personales y de envío. En Colombia el departamento y la ciudad salen de la lista oficial (DANE),
 *  que es lo que necesita la transportadora para cotizar. */
export function ProfileFields({ u = {}, onDestChange }: { u?: U; onDestChange?: (d: Dest) => void }) {
  const listId = useId();
  const country = "Colombia"; // por ahora solo clientes y envíos en Colombia
  const [dep, setDep] = useState(matchDepartment(u.department ?? "") ?? u.department ?? "");
  const [city, setCity] = useState(u.city ?? "");
  const [address, setAddress] = useState(u.address ?? "");
  const colombia = /^\s*colombia\s*$/i.test(country);
  const cities = useMemo(() => (colombia ? daneData().get(dep) ?? [] : []), [colombia, dep]);
  const valid = colombia ? Boolean(daneData().has(dep) && daneCode(city, dep)) : city.trim().length > 1 && dep.trim().length > 1;

  useEffect(() => { onDestChange?.({ country, department: dep, city, address, valid }); }, [country, dep, city, address, valid, onDestChange]);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><label className="label">Nombre completo</label><input name="name" required defaultValue={u.name ?? ""} className="input" autoComplete="name" /></div>
      <div><label className="label">Tipo de documento</label>
        <select name="documentType" defaultValue={u.documentType ?? "CC"} className="input">
          <option value="CC">Cédula de ciudadanía</option><option value="CE">Cédula de extranjería</option>
          <option value="TI">Tarjeta de identidad</option><option value="NIT">NIT</option><option value="PP">Pasaporte</option>
        </select>
      </div>
      <div><label className="label">Número de documento</label><input name="documentNumber" required defaultValue={u.documentNumber ?? ""} className="input" /></div>
      <div><label className="label">Teléfono / celular</label><input name="phone" required defaultValue={u.phone ?? ""} className="input" autoComplete="tel" placeholder="300 123 4567" inputMode="tel" /></div>
      <div><label className="label">País</label>
        <input type="hidden" name="country" value="Colombia" />
        <div className="input flex items-center gap-2 bg-gray-50 text-gray-700" title="Por ahora solo atendemos y enviamos dentro de Colombia">🇨🇴 Colombia</div>
      </div>
      <div><label className="label">Departamento</label>
        {colombia ? (
          <select name="department" required value={daneData().has(dep) ? dep : ""} onChange={(e) => { setDep(e.target.value); setCity(""); }} className="input">
            <option value="" disabled>Elige el departamento</option>
            {[...daneData().keys()].map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        ) : (
          <input name="department" required value={dep} onChange={(e) => setDep(e.target.value)} className="input" placeholder="Estado / provincia" />
        )}
      </div>
      <div><label className="label">Ciudad / municipio</label>
        <input name="city" required value={city} onChange={(e) => setCity(e.target.value)} list={colombia ? listId : undefined} className="input"
          autoComplete="off" placeholder={colombia ? (dep ? "Escribe y elige de la lista" : "Primero elige el departamento") : "Ciudad"} disabled={colombia && !daneData().has(dep)} />
        {colombia && <datalist id={listId}>{cities.map((c) => <option key={c.code} value={c.name} />)}</datalist>}
        {colombia && city.trim().length > 2 && daneData().has(dep) && !daneCode(city, dep) && <p className="mt-1 text-xs font-semibold text-amber-700">Elige la ciudad tal como aparece en la lista.</p>}
      </div>
      <div className="sm:col-span-2"><label className="label">Dirección de envío</label><input name="address" required value={address} onChange={(e) => setAddress(e.target.value)} className="input" autoComplete="street-address" placeholder="Calle 10 # 5-20, Barrio, Apto" /></div>
      <div><label className="label">Código postal (opcional)</label><input name="postalCode" defaultValue={u.postalCode ?? ""} className="input" /></div>
    </div>
  );
}
