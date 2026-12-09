import { redirect } from "next/navigation";
// La página "Logo de la tienda" ahora es parte de "Apariencia de la tienda"
export default function Marca() { redirect("/admin/apariencia"); }
