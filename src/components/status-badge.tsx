import { STATUS_COLOR, STATUS_LABEL } from "@/lib/utils";
export function StatusBadge({ status }: { status: string }) {
  return <span className={`badge ${STATUS_COLOR[status] ?? "bg-gray-100"}`}>{STATUS_LABEL[status] ?? status}</span>;
}
