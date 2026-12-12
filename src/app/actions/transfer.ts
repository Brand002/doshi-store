"use server";
import { readUpload } from "@/lib/upload-server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { approveTransfer, MAX_PROOF_BYTES, rejectTransfer, saveTransferQr, saveTransferSettings, getTransferSettings, type PaymentMode } from "@/lib/transfer";
import { sniffImage } from "@/lib/security";

export type TState = { error?: string; ok?: string } | undefined;

export async function approveTransferAction(orderId: string) {
  const admin = await requireAdmin();
  await approveTransfer(orderId, admin.name);
  revalidatePath(`/admin/pedidos/${orderId}`);
  revalidatePath("/admin/pedidos");
}

export async function rejectTransferAction(orderId: string, fd: FormData) {
  const admin = await requireAdmin();
  const reason = String(fd.get("reason") || "").trim().slice(0, 300) || "El comprobante no coincide con un pago recibido.";
  await rejectTransfer(orderId, admin.name, reason);
  revalidatePath(`/admin/pedidos/${orderId}`);
  revalidatePath("/admin/pedidos");
}

export async function saveTransferSettingsAction(_: TState, fd: FormData): Promise<TState> {
  await requireAdmin();
  const cur = await getTransferSettings();
  const mode = (["transfer", "both", "wompi"] as const).includes(fd.get("mode") as PaymentMode) ? (fd.get("mode") as PaymentMode) : cur.mode;
  const t = (k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
  const next = { mode, keyLabel: t("keyLabel", 40) || "Llave Bre-B", key: t("key", 80), holder: t("holder", 80), bank: t("bank", 60), instructions: t("instructions", 500) };

  const f = await readUpload(fd.get("qr"));
  if (fd.get("removeQr") === "on") await saveTransferQr(null);
  else if (f) {
    if (f.size > 8 * 1024 * 1024) return { error: "La imagen del QR es muy pesada (máximo 8 MB)." };
    const data = f.data;
    const mime = sniffImage(data);
    if (!mime) return { error: "El QR debe ser una imagen JPG, PNG o WEBP." };
    await saveTransferQr({ mime, data });
  }
  const hasQr = (await getTransferSettings()).hasQr;
  if (mode !== "wompi" && !next.key && !hasQr) return { error: "Para cobrar por transferencia sube el QR o escribe la llave." };
  await saveTransferSettings(next);
  revalidatePath("/admin/pagos");
  return { ok: "Datos de pago guardados ✔" };
}
