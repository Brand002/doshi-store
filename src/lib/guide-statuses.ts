export const GUIDE_STATUSES = ["Generada", "Despachada", "En tránsito", "Entregada", "Devuelta"] as const;
export type GuideStatus = (typeof GUIDE_STATUSES)[number];
