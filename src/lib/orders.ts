import "server-only";
import { randomBytes } from "node:crypto";

export function newReference() {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `DOSHI-${ymd}-${randomBytes(4).toString("hex").toUpperCase()}`;
}
