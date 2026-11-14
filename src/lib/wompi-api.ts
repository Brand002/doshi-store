import "server-only";
import { integritySignature, wompiApi, wompiPublicKey, wompiEnv } from "./wompi";

/**
 * Pago propio dentro de la tienda usando la API de Wompi (solo Tarjeta, Nequi y PSE).
 * Se usa la llave PÚBLICA + la firma de integridad: la llave privada no hace falta y no se guarda.
 * Los datos de la tarjeta nunca pasan por este servidor: el navegador los envía directo a Wompi y recibe un token.
 */

type Acceptance = { acceptanceToken: string; termsUrl: string; personalAuthToken: string; personalDataUrl: string };
const g = globalThis as unknown as { __wompiAcc?: { at: number; v: Acceptance; key: string }; __wompiBanks?: { at: number; v: Bank[]; key: string } };
export type Bank = { code: string; name: string };

async function wompiFetch(path: string, init?: RequestInit) {
  const res = await fetch(`${wompiApi()}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${wompiPublicKey()}`, ...(init?.headers ?? {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const json = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, json };
}

/** Tokens de aceptación del reglamento y de tratamiento de datos (Wompi los exige en cada transacción). */
export async function getAcceptance(): Promise<Acceptance> {
  const key = wompiPublicKey();
  const c = g.__wompiAcc;
  if (c && c.key === key && Date.now() - c.at < 10 * 60_000) return c.v;
  const r = await wompiFetch(`/merchants/${encodeURIComponent(key)}`);
  if (!r.ok) throw new Error(`Wompi no respondió (${r.status})`);
  const d = r.json.data;
  const v = {
    acceptanceToken: d.presigned_acceptance.acceptance_token,
    termsUrl: d.presigned_acceptance.permalink,
    personalAuthToken: d.presigned_personal_data_auth?.acceptance_token ?? "",
    personalDataUrl: d.presigned_personal_data_auth?.permalink ?? "",
  };
  g.__wompiAcc = { at: Date.now(), v, key };
  return v;
}

/** Bancos para PSE (en pruebas Wompi devuelve "Banco que aprueba" / "Banco que declina"). */
export async function getPseBanks(): Promise<Bank[]> {
  const key = wompiPublicKey();
  const c = g.__wompiBanks;
  if (c && c.key === key && Date.now() - c.at < 60 * 60_000) return c.v;
  const r = await wompiFetch("/pse/financial_institutions");
  if (!r.ok) return [];
  const v: Bank[] = (r.json.data ?? [])
    .map((b: { financial_institution_code: string; financial_institution_name: string }) => ({ code: String(b.financial_institution_code), name: b.financial_institution_name }))
    .filter((b: Bank) => b.code !== "0");
  g.__wompiBanks = { at: Date.now(), v, key };
  return v;
}

export type PayMethod =
  | { type: "CARD"; token: string; installments: number }
  | { type: "NEQUI"; phone: string }
  | { type: "PSE"; userType: 0 | 1; docType: string; doc: string; bank: string };

type OrderForPay = { reference: string; total: number; shipEmail: string; shipName: string; shipPhone: string; shipAddress: string; shipCity: string; shipDepartment: string; shipCountry: string };

export async function createTransaction(o: OrderForPay, m: PayMethod) {
  const acc = await getAcceptance();
  const amountInCents = o.total * 100;
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  const phone = o.shipPhone.replace(/\D/g, "").slice(-10);

  const payment_method =
    m.type === "CARD" ? { type: "CARD", token: m.token, installments: m.installments }
    : m.type === "NEQUI" ? { type: "NEQUI", phone_number: m.phone }
    : { type: "PSE", user_type: m.userType, user_legal_id_type: m.docType, user_legal_id: m.doc, financial_institution_code: m.bank, payment_description: `Pedido ${o.reference}`.slice(0, 30) };

  const body = {
    acceptance_token: acc.acceptanceToken,
    ...(acc.personalAuthToken ? { accept_personal_auth: acc.personalAuthToken } : {}),
    amount_in_cents: amountInCents,
    currency: "COP",
    signature: integritySignature(o.reference, amountInCents),
    customer_email: o.shipEmail,
    reference: o.reference,
    payment_method,
    ...(site ? { redirect_url: `${site}/pedido/resultado` } : {}),
    customer_data: { phone_number: phone, full_name: o.shipName.slice(0, 60) },
    shipping_address: {
      address_line_1: o.shipAddress.slice(0, 60), country: "CO", region: o.shipDepartment.slice(0, 40), city: o.shipCity.slice(0, 40),
      name: o.shipName.slice(0, 60), phone_number: phone,
    },
  };
  const r = await wompiFetch("/transactions", { method: "POST", body: JSON.stringify(body) });
  if (!r.ok) {
    const msgs = r.json?.error?.messages;
    const detail = msgs ? Object.values(msgs).flat().join(" ") : r.json?.error?.reason || `error ${r.status}`;
    console.error("[wompi] no se pudo crear la transacción", r.status, JSON.stringify(r.json?.error ?? {}).slice(0, 400));
    throw new Error(String(detail));
  }
  return r.json.data as { id: string; status: string };
}

export type TxInfo = { id: string; reference: string; status: string; statusMessage: string | null; method: string | null; asyncUrl: string | null; amount_in_cents: number; currency: string };

export async function getTransaction(id: string): Promise<TxInfo | null> {
  const r = await wompiFetch(`/transactions/${encodeURIComponent(id)}`);
  if (!r.ok) return null;
  const d = r.json.data;
  return {
    id: d.id, reference: d.reference, status: d.status, statusMessage: d.status_message ?? null,
    method: d.payment_method_type ?? null, asyncUrl: d.payment_method?.extra?.async_payment_url ?? null,
    amount_in_cents: d.amount_in_cents, currency: d.currency,
  };
}

export const isSandbox = () => wompiEnv() === "sandbox";
