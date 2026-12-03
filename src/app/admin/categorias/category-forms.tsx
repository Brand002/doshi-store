"use client";
import { CategoryIcon, TagIcon } from "@/components/icons";
import { useEffect, useRef, useState } from "react";
import { useFormState } from "react-dom";
import { saveCategoryAction, deleteCategoryAction } from "@/app/actions/admin";
import { SubmitButton, FormMessage } from "@/components/forms/submit-button";
import { ConfirmButton } from "../confirm-button";

export function NewCategoryForm({ nextPosition }: { nextPosition: number }) {
  const [state, action] = useFormState(saveCategoryAction, undefined);
  const ref = useRef<HTMLFormElement>(null);
  const [newName, setNewName] = useState("");
  useEffect(() => { if (state?.ok) { ref.current?.reset(); setNewName(""); } }, [state]);
  return (
    <form ref={ref} action={action} className="card space-y-3 p-5">
      <h2 className="font-black">Nueva categoría</h2>
      <div className="grid grid-cols-[60px_1fr_72px] items-end gap-2 sm:grid-cols-[72px_1fr_96px_auto] sm:gap-3">
        <div><span className="label">Ícono</span><span className={`grid h-[42px] place-items-center rounded-xl transition ${newName.trim() ? "bg-doshi-50 text-doshi-600" : "border border-dashed border-doshi-200 text-doshi-400"}`} title="Se elige solo según el nombre">{newName.trim() ? <CategoryIcon name={newName} className="h-5 w-5" /> : <TagIcon className="h-5 w-5" />}</span></div>
        <div><label className="label">Nombre</label><input name="name" required className="input" placeholder="Ej: Peluches" value={newName} onChange={(e) => setNewName(e.target.value)} /></div>
        <div><label className="label">Posición</label><input name="position" type="number" defaultValue={nextPosition} className="input" /></div>
        <SubmitButton className="btn-primary col-span-3 sm:col-span-1" pendingText="…">Crear</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

type C = { id: string; name: string; emoji: string | null; position: number; count: number };

export function CategoryRow({ c }: { c: C }) {
  const [state, action] = useFormState(saveCategoryAction, undefined);
  return (
    <div className="px-4 pt-3">
      <div className="grid grid-cols-[52px_1fr_64px] items-center gap-2 sm:grid-cols-[64px_1fr_80px_auto] sm:gap-3">
        <form id={`cat-${c.id}`} action={action} className="contents">
          <input type="hidden" name="id" value={c.id} />
          <span className="grid h-[42px] place-items-center rounded-xl bg-doshi-50 text-doshi-600" title="El ícono se elige solo según el nombre"><CategoryIcon name={c.name} className="h-5 w-5" /></span>
          <input name="name" defaultValue={c.name} required className="input" />
          <input name="position" type="number" defaultValue={c.position} className="input" />
        </form>
        <div className="col-span-3 flex justify-end gap-2 sm:col-span-1 sm:w-40">
          <SubmitInForm formId={`cat-${c.id}`} />
          <form action={deleteCategoryAction}>
            <input type="hidden" name="id" value={c.id} />
            <ConfirmButton message={`¿Eliminar la categoría “${c.name}”? Sus ${c.count} producto(s) quedarán sin categoría.`} className="btn-danger px-3 py-1.5 text-xs">Eliminar</ConfirmButton>
          </form>
        </div>
      </div>
      <div className="mt-2"><FormMessage state={state} /></div>
    </div>
  );
}

function SubmitInForm({ formId }: { formId: string }) {
  return <button type="submit" form={formId} className="btn-secondary px-3 py-1.5 text-xs">Guardar</button>;
}
