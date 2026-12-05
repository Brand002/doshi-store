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

/** Ícono de línea para una categoría según su nombre (si no coincide, una etiqueta) */
export function CategoryIcon({ name, className = "h-4 w-4" }: { name: string; className?: string }) {
  const n = name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (/mug|taza|vaso|termo/.test(n)) return <CupIcon className={className} />;
  if (/camis|ropa|buzo|hoodie|gorra/.test(n)) return <ShirtIcon className={className} />;
  if (/pin/.test(n)) return <PinIcon className={className} />;
  if (/boton/.test(n)) return <ButtonIcon className={className} />;
  if (/llaver/.test(n)) return <KeyIcon className={className} />;
  if (/sticker|calcoman|pegatin/.test(n)) return <StickerIcon className={className} />;
  if (/poster|cuadro|lamina|afiche/.test(n)) return <ImageIcon className={className} />;
  if (/postal|tarjeta|carta/.test(n)) return <MailIcon className={className} />;
  if (/peluch|muñec|munec/.test(n)) return <TeddyIcon className={className} />;
  if (/todo|tienda/.test(n)) return <BagIcon className={className} />;
  return <TagIcon className={className} />;
}
