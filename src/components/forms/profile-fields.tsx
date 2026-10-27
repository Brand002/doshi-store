type U = Partial<{ name: string | null; phone: string | null; documentType: string | null; documentNumber: string | null; address: string | null; city: string | null; department: string | null; country: string | null; postalCode: string | null }>;

export function ProfileFields({ u = {} }: { u?: U }) {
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
      <div><label className="label">Teléfono / celular</label><input name="phone" required defaultValue={u.phone ?? ""} className="input" autoComplete="tel" placeholder="3001234567" /></div>
      <div><label className="label">País</label><input name="country" required defaultValue={u.country ?? "Colombia"} className="input" autoComplete="country-name" /></div>
      <div><label className="label">Departamento / Estado</label><input name="department" required defaultValue={u.department ?? ""} className="input" placeholder="Cundinamarca" /></div>
      <div><label className="label">Ciudad</label><input name="city" required defaultValue={u.city ?? ""} className="input" autoComplete="address-level2" placeholder="Girardot" /></div>
      <div className="sm:col-span-2"><label className="label">Dirección de envío</label><input name="address" required defaultValue={u.address ?? ""} className="input" autoComplete="street-address" placeholder="Calle 10 # 5-20, Barrio, Apto" /></div>
      <div><label className="label">Código postal (opcional)</label><input name="postalCode" defaultValue={u.postalCode ?? ""} className="input" /></div>
    </div>
  );
}
