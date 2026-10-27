import { DoshiMark } from "./logo";
export function Footer() {
  return (
    <footer className="mt-16 border-t border-doshi-100 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-gray-500 md:flex-row">
        <div className="flex items-center gap-2"><DoshiMark className="h-7 w-7" /> © {new Date().getFullYear()} Doshi Store · Girardot, Colombia</div>
        <div className="flex items-center gap-3 font-semibold">
          <span>Pagos seguros con Wompi</span>
          <span className="badge bg-doshi-100 text-doshi-800">PSE</span>
          <span className="badge bg-blue-100 text-blue-800">VISA</span>
          <span className="badge bg-orange-100 text-orange-800">Mastercard</span>
        </div>
      </div>
    </footer>
  );
}
