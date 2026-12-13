type P = { className?: string };
const base = (d: React.ReactNode, className = "h-5 w-5") => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>{d}</svg>
);
export const CartIcon = ({ className }: P) => base(<><circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" /><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6" /></>, className);
export const SearchIcon = ({ className }: P) => base(<><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>, className);
export const UserIcon = ({ className }: P) => base(<><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>, className);
export const MenuIcon = ({ className }: P) => base(<path d="M3 6h18M3 12h18M3 18h18" />, className);
export const BoxIcon = ({ className }: P) => base(<><path d="M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7z" /><path d="m3.3 7 8.7 5 8.7-5M12 22V12" /></>, className);
export const TagIcon = ({ className }: P) => base(<><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z" /><circle cx="7" cy="7" r="1.5" /></>, className);
export const HomeIcon = ({ className }: P) => base(<><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M9 22V12h6v10" /></>, className);
export const ClipboardIcon = ({ className }: P) => base(<><rect x="8" y="2" width="8" height="4" rx="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /></>, className);
export const TrashIcon = ({ className }: P) => base(<><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /></>, className);
export const PrinterIcon = ({ className }: P) => base(<><path d="M6 9V2h12v7" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" rx="1" /></>, className);
export const DownloadIcon = ({ className }: P) => base(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5M12 15V3" /></>, className);
export const PencilIcon = ({ className }: P) => base(<><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>, className);
export const CopyIcon = ({ className }: P) => base(<><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>, className);
export const ChartIcon = ({ className }: P) => base(<><path d="M3 3v18h18" /><path d="m7 15 4-4 3 3 6-6" /><path d="M16 8h4v4" /></>, className);
export const PlusIcon = ({ className }: P) => base(<path d="M12 5v14M5 12h14" />, className);
export const UsersIcon = ({ className }: P) => base(<><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></>, className);
export const TruckIcon = ({ className }: P) => base(<><path d="M1 3h15v13H1z" /><path d="M16 8h4l3 3v5h-7z" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" /></>, className);
export const ChatIcon = ({ className }: P) => base(<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />, className);
export const MegaphoneIcon = ({ className }: P) => base(<><path d="M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1z" /><path d="M16 8.5a5 5 0 0 1 0 7M19 5.5a9 9 0 0 1 0 13" /></>, className);
export const CardIcon = ({ className }: P) => base(<><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20M6 15h4" /></>, className);
export const ExternalIcon = ({ className }: P) => base(<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><path d="M15 3h6v6M10 14 21 3" /></>, className);
export const LogoutIcon = ({ className }: P) => base(<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></>, className);
export const GearIcon = ({ className }: P) => base(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>, className);
export const HelpIcon = ({ className }: P) => base(<><circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" /></>, className);
export const LockIcon = ({ className }: P) => base(<><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>, className);
export const PaletteIcon = ({ className }: P) => base(<><path d="M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4.5 4H16a2 2 0 0 0-1.5 3.3A1.6 1.6 0 0 1 12 22z" /><circle cx="7.5" cy="10.5" r="1" /><circle cx="12" cy="7.5" r="1" /><circle cx="16.5" cy="10.5" r="1" /></>, className);
export const ChevronRightIcon = ({ className }: P) => base(<path d="m9 18 6-6-6-6" />, className);
export const SunIcon = ({ className }: P) => base(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>, className);
export const MoonIcon = ({ className }: P) => base(<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />, className);
export const MonitorIcon = ({ className }: P) => base(<><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" /></>, className);
export const CupIcon = ({ className }: P) => base(<><path d="M17 8h1a4 4 0 0 1 0 8h-1" /><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z" /><path d="M7 2v2M11 2v2M15 2v2" /></>, className);
export const ShirtIcon = ({ className }: P) => base(<path d="M20.4 6.6 16 4a4 4 0 0 1-8 0L3.6 6.6a1 1 0 0 0-.5 1.2l1.2 3.4a1 1 0 0 0 1.2.6L7 11.4V20a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-8.6l1.5.4a1 1 0 0 0 1.2-.6l1.2-3.4a1 1 0 0 0-.5-1.2z" />, className);
export const PinIcon = ({ className }: P) => base(<><path d="M12 17v5" /><path d="M9 10.8V4h6v6.8l2.6 2.7a1 1 0 0 1-.7 1.7H7.1a1 1 0 0 1-.7-1.7z" /><path d="M8 4h8" /></>, className);
export const ButtonIcon = ({ className }: P) => base(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /></>, className);
export const KeyIcon = ({ className }: P) => base(<><circle cx="7.5" cy="15.5" r="4.5" /><path d="m10.7 12.3 9.3-9.3M17 6l3 3M14 9l2 2" /></>, className);
export const StickerIcon = ({ className }: P) => base(<><path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9.5L21 14.5V5a2 2 0 0 0-2-2z" /><path d="M14 21v-5a2 2 0 0 1 2-2h5" /><path d="M8 13h.01M16 9h.01M9 17c1.5 1 4.5 1 6-1" /></>, className);
export const ImageIcon = ({ className }: P) => base(<><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" /></>, className);
export const MailIcon = ({ className }: P) => base(<><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></>, className);
export const TeddyIcon = ({ className }: P) => base(<><circle cx="6" cy="6" r="2.5" /><circle cx="18" cy="6" r="2.5" /><circle cx="12" cy="12" r="7" /><circle cx="12" cy="14.5" r="2" /><path d="M9.5 10h.01M14.5 10h.01" /></>, className);
export const BagIcon = ({ className }: P) => base(<><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><path d="M3 6h18M16 10a4 4 0 0 1-8 0" /></>, className);

export const StandeeIcon = ({ className }: P) => base(<><circle cx="12" cy="5.5" r="2.5" /><path d="M8.5 17v-4.5a3.5 3.5 0 0 1 7 0V17" /><rect x="5" y="17" width="14" height="4" rx="1" /></>, className);
export const SparklesIcon = ({ className }: P) => base(<><path d="m12 3 1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" /><path d="m19 15 .7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z" /></>, className);
export const NotebookIcon = ({ className }: P) => base(<><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 3v18M12.5 8H16M12.5 12H16" /></>, className);
export const GiftIcon = ({ className }: P) => base(<><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" /><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5" /></>, className);
export const HeartIcon = ({ className }: P) => base(<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z" />, className);
export const StarIcon = ({ className }: P) => base(<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2L5.8 21 7 14.2 2 9.3l6.9-1z" />, className);
export const PlantIcon = ({ className }: P) => base(<><path d="M7 14h10l-1.5 7h-7z" /><path d="M12 14V9" /><path d="M12 9c0-3 2-5 5-5 0 3-2 5-5 5zM12 11c0-2.5-1.7-4-4-4 0 2.5 1.7 4 4 4z" /></>, className);
export const CandleIcon = ({ className }: P) => base(<><rect x="8" y="10" width="8" height="11" rx="1" /><path d="M12 2c1.5 2 2 3 2 4a2 2 0 0 1-4 0c0-1 .5-2 2-4zM12 8v2" /></>, className);
export const LampIcon = ({ className }: P) => base(<><path d="M8 2h8l3 9H5z" /><path d="M12 11v8M8 21h8" /></>, className);
export const BookmarkIcon = ({ className }: P) => base(<path d="m19 21-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />, className);
export const CalendarIcon = ({ className }: P) => base(<><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>, className);
export const ToteIcon = ({ className }: P) => base(<><path d="M4 8h16l-1 13H5z" /><path d="M8.5 8V6a3.5 3.5 0 0 1 7 0v2" /></>, className);
export const CapIcon = ({ className }: P) => base(<><path d="M4 16a8 8 0 0 1 16 0z" /><path d="M12 8V6.5M20 16h2" /></>, className);
export const PhoneIcon = ({ className }: P) => base(<><rect x="6" y="2" width="12" height="20" rx="2" /><path d="M11 18h2" /></>, className);
export const MagnetIcon = ({ className }: P) => base(<><path d="M6 3v8a6 6 0 0 0 12 0V3h-4v8a2 2 0 0 1-4 0V3z" /><path d="M6 7h4M14 7h4" /></>, className);
export const TapeIcon = ({ className }: P) => base(<><circle cx="10" cy="12" r="7" /><circle cx="10" cy="12" r="2.5" /><path d="M17 12h5v4h-5" /></>, className);
export const StickerSheetIcon = ({ className }: P) => base(<><rect x="4" y="3" width="16" height="18" rx="2" /><circle cx="9" cy="8.5" r="2" /><circle cx="15" cy="8.5" r="2" /><circle cx="9" cy="15" r="2" /><circle cx="15" cy="15" r="2" /></>, className);

/** Íconos que el admin puede elegir para una categoría (clave → nombre e ícono) */
export const CATEGORY_ICONS = [
  { key: "cup", label: "Mug / taza", C: CupIcon },
  { key: "shirt", label: "Camiseta / ropa", C: ShirtIcon },
  { key: "cap", label: "Gorra", C: CapIcon },
  { key: "pin", label: "Pin", C: PinIcon },
  { key: "button", label: "Botón", C: ButtonIcon },
  { key: "key", label: "Llavero", C: KeyIcon },
  { key: "sticker", label: "Sticker", C: StickerIcon },
  { key: "stickersheet", label: "Hoja de stickers", C: StickerSheetIcon },
  { key: "poster", label: "Póster / cuadro", C: ImageIcon },
  { key: "postal", label: "Postal / carta", C: MailIcon },
  { key: "standee", label: "Standee / figura", C: StandeeIcon },
  { key: "teddy", label: "Peluche", C: TeddyIcon },
  { key: "home", label: "Decoración / hogar", C: HomeIcon },
  { key: "lamp", label: "Lámpara", C: LampIcon },
  { key: "candle", label: "Vela", C: CandleIcon },
  { key: "plant", label: "Planta / maceta", C: PlantIcon },
  { key: "notebook", label: "Cuaderno / papelería", C: NotebookIcon },
  { key: "pencil", label: "Lápiz / esfero", C: PencilIcon },
  { key: "bookmark", label: "Separador", C: BookmarkIcon },
  { key: "calendar", label: "Calendario / agenda", C: CalendarIcon },
  { key: "tape", label: "Washi tape / cinta", C: TapeIcon },
  { key: "palette", label: "Arte / pintura", C: PaletteIcon },
  { key: "magnet", label: "Imán", C: MagnetIcon },
  { key: "phone", label: "Celular / funda", C: PhoneIcon },
  { key: "tote", label: "Bolsa / tote bag", C: ToteIcon },
  { key: "bag", label: "Tienda / compras", C: BagIcon },
  { key: "gift", label: "Regalo / kit", C: GiftIcon },
  { key: "heart", label: "Corazón", C: HeartIcon },
  { key: "star", label: "Estrella", C: StarIcon },
  { key: "sparkles", label: "Destellos / novedades", C: SparklesIcon },
  { key: "tag", label: "Etiqueta (genérico)", C: TagIcon },
] as const;
export type CategoryIconKey = (typeof CATEGORY_ICONS)[number]["key"];
export const isCategoryIconKey = (k: unknown): k is CategoryIconKey => typeof k === "string" && CATEGORY_ICONS.some((i) => i.key === k);

/** Ícono automático según el nombre de la categoría (si no coincide, una etiqueta) */
export function iconKeyForName(name: string): CategoryIconKey {
  const n = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/mug|taza|vaso|termo/.test(n)) return "cup";
  if (/gorra/.test(n)) return "cap";
  if (/camis|ropa|buzo|hoodie/.test(n)) return "shirt";
  if (/hoja.*stick|stick.*hoja|plancha/.test(n)) return "stickersheet";
  if (/pin/.test(n)) return "pin";
  if (/boton/.test(n)) return "button";
  if (/llaver/.test(n)) return "key";
  if (/sticker|stiker|calcoman|pegatin/.test(n)) return "sticker";
  if (/standee|figura|acrilico de pie/.test(n)) return "standee";
  if (/poster|cuadro|lamina|afiche/.test(n)) return "poster";
  if (/postal|tarjeta|carta/.test(n)) return "postal";
  if (/peluch|muñec|munec/.test(n)) return "teddy";
  if (/decora|hogar|adorno/.test(n)) return "home";
  if (/lampara/.test(n)) return "lamp";
  if (/vela/.test(n)) return "candle";
  if (/planta|maceta/.test(n)) return "plant";
  if (/papeler|cuaderno|libreta|block|bitacora/.test(n)) return "notebook";
  if (/lapiz|esfero|boligraf|marcador/.test(n)) return "pencil";
  if (/separador|marcapag/.test(n)) return "bookmark";
  if (/calendar|agenda|planner/.test(n)) return "calendar";
  if (/washi|cinta/.test(n)) return "tape";
  if (/arte|pintura|ilustra/.test(n)) return "palette";
  if (/iman/.test(n)) return "magnet";
  if (/funda|carcasa|celular|phone/.test(n)) return "phone";
  if (/bolsa|tote/.test(n)) return "tote";
  if (/regalo|kit|combo|caja sorpresa/.test(n)) return "gift";
  if (/novedad|nuevo/.test(n)) return "sparkles";
  if (/todo|tienda/.test(n)) return "bag";
  return "tag";
}

/** Dibuja un ícono por su clave */
export function IconByKey({ k, className = "h-4 w-4" }: { k: string | null | undefined; className?: string }) {
  const C = CATEGORY_ICONS.find((i) => i.key === k)?.C ?? TagIcon;
  return <C className={className} />;
}
