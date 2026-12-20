"use client";
import { CATEGORY_ICONS, IconByKey, iconKeyForName } from "@/components/icons";
import { useEffect, useRef, useState } from "react";
import { useFormState } from "react-dom";
import { saveCategoryAction, deleteCategoryAction } from "@/app/actions/admin";
import { SubmitButton, FormMessage } from "@/components/forms/submit-button";
import { ConfirmButton } from "../confirm-button";

export function NewCategoryForm({ nextPosition }: { nextPosition: number }) {
  const [state, action] = useFormState(saveCategoryAction, undefined);
  const ref = useRef<HTMLFormElement>(null);
  const [newName, setNewName] = useState("");
  const [icon, setIcon] = useState("");
  useEffect(() => { if (state?.ok) { ref.current?.reset(); setNewName(""); setIcon(""); } }, [state]);
  return (
    <form ref={ref} action={action} className="card space-y-3 p-5">
      <h2 className="font-black">Nueva categoría</h2>
      <div className="grid grid-cols-[60px_1fr_72px] items-end gap-2 sm:grid-cols-[72px_1fr_96px_auto] sm:gap-3">
        <div><span className="label">Ícono</span><IconPicker name={newName} value={icon} onChange={setIcon} /></div>
        <div><label className="label">Nombre</label><input name="name" required className="input" placeholder="Ej: Papelería" value={newName} onChange={(e) => setNewName(e.target.value)} /></div>
        <div><label className="label">Posición</label><input name="position" type="number" defaultValue={nextPosition} className="input" /></div>
        <SubmitButton className="btn-primary col-span-3 sm:col-span-1" pendingText="…">Crear</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

/** Botón con el ícono actual; al tocarlo se abre la lista de íconos para elegir (o "Automático" según el nombre) */
function IconPicker({ name, value, onChange, form }: { name: string; value: string; onChange: (v: string) => void; form?: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  const current = value || iconKeyForName(name || "");
  const cell = (k: string, label: string, sel: boolean) =>
    `flex flex-col items-center gap-1 rounded-xl border-2 p-2 text-[10px] font-semibold leading-tight transition ${sel ? "border-doshi-600 bg-doshi-50 text-doshi-800" : "border-transparent text-gray-600 hover:bg-doshi-50"}`;
  return (
    <div ref={box} className="relative">
      <input type="hidden" name="icon" value={value} form={form} />
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="dialog" aria-expanded={open}
        className="relative grid h-[42px] w-full place-items-center rounded-xl border border-doshi-200 bg-doshi-50 text-doshi-600 transition hover:border-doshi-400"
        title={value ? "Ícono elegido · toca para cambiarlo" : "Automático según el nombre · toca para elegir otro"}>
        <IconByKey k={current} className="h-5 w-5" />
        <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-doshi-600 text-[9px] font-black text-white">✎</span>
      </button>
      {open && (
        <div role="dialog" aria-label="Elegir ícono" className="absolute left-0 top-12 z-40 w-[300px] rounded-2xl border border-doshi-100 bg-white p-3 shadow-xl sm:w-[380px]">
          <p className="mb-2 text-xs font-bold text-gray-500">Elige el ícono de la categoría</p>
          <div className="grid max-h-72 grid-cols-4 gap-1 overflow-y-auto sm:grid-cols-5">
            <button type="button" onClick={() => { onChange(""); setOpen(false); }} className={cell("", "Automático", !value)}>
              <span className="relative"><IconByKey k={iconKeyForName(name || "")} className="h-6 w-6" /><span className="absolute -right-2 -top-1 text-[9px]">✨</span></span>Automático
            </button>
            {CATEGORY_ICONS.map((i) => (
              <button key={i.key} type="button" onClick={() => { onChange(i.key); setOpen(false); }} className={cell(i.key, i.label, value === i.key)} title={i.label}>
                <i.C className="h-6 w-6" />{i.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

type C = { id: string; name: string; emoji: string | null; icon?: string | null; position: number; count: number; showInAll?: boolean };

export function CategoryRow({ c }: { c: C }) {
  const [state, action] = useFormState(saveCategoryAction, undefined);
  const [name, setName] = useState(c.name);
  const [icon, setIcon] = useState(c.icon ?? "");
  return (
    <div className="px-4 pt-3">
      <div className="grid grid-cols-[52px_1fr_64px] items-center gap-2 sm:grid-cols-[64px_1fr_80px_auto] sm:gap-3">
        <form id={`cat-${c.id}`} action={action} className="contents">
          <input type="hidden" name="id" value={c.id} />
          <IconPicker name={name} value={icon} onChange={setIcon} form={`cat-${c.id}`} />
          <input name="name" value={name} onChange={(e) => setName(e.target.value)} required className="input" />
          <input name="position" type="number" defaultValue={c.position} className="input" />
          <input type="hidden" name="showInAllField" value="1" />
        </form>
        <div className="col-span-3 flex justify-end gap-2 sm:col-span-1 sm:w-40">
          <SubmitInForm formId={`cat-${c.id}`} />
          <form action={deleteCategoryAction}>
            <input type="hidden" name="id" value={c.id} />
            <ConfirmButton message={`¿Eliminar la categoría “${c.name}”? Sus ${c.count} producto(s) quedarán sin categoría.`} className="btn-danger px-3 py-1.5 text-xs">Eliminar</ConfirmButton>
          </form>
        </div>
      </div>
      <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm text-gray-700">
        <input type="checkbox" name="showInAll" form={`cat-${c.id}`} defaultChecked={c.showInAll !== false} className="h-4 w-4 accent-doshi-600" />
        <span><b>Mostrar en la página principal</b> <span className="text-xs text-gray-500">(en “Todo” y Novedades; si la desmarcas, sus productos solo salen al entrar a la categoría o al buscarlos)</span></span>
      </label>
      <div className="mt-2"><FormMessage state={state} /></div>
    </div>
  );
}

function SubmitInForm({ formId }: { formId: string }) {
  return <button type="submit" form={formId} className="btn-secondary px-3 py-1.5 text-xs">Guardar</button>;
}
