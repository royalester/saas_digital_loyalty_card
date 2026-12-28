import {
  ArrowLeft, ArrowRightLeft, Bell, Check, ChevronRight, CircleCheck, CircleHelp, Clock, CreditCard, Download, Ellipsis, Gift, House, IdCard, Languages,
  LogOut, Menu, MessageSquare, Palette, PartyPopper, Pause, Play, Plus, Printer, QrCode, Receipt, RefreshCw, ScanLine, ScrollText, Search, Settings,
  ShieldCheck, Smartphone, Sparkles, Star, Store, TriangleAlert, Undo2, UserRound, UserRoundPlus, Users, UsersRound, WalletCards, X, Lock, Mail, MapPin, Phone, Link2,
} from "lucide-react";

export const icons = {
  back: ArrowLeft, move: ArrowRightLeft, bell: Bell, check: Check, chevron: ChevronRight, ok: CircleCheck, help: CircleHelp, clock: Clock, plan: CreditCard,
  download: Download, more: Ellipsis, gift: Gift, home: House, card: IdCard, lang: Languages, signOut: LogOut, menu: Menu, text: MessageSquare, design: Palette,
  party: PartyPopper, pause: Pause, play: Play, plus: Plus, print: Printer, qr: QrCode, receipt: Receipt, refresh: RefreshCw, scan: ScanLine, log: ScrollText,
  search: Search, settings: Settings, admin: ShieldCheck, phone: Smartphone, sparkle: Sparkles, star: Star, shop: Store, warn: TriangleAlert, undo: Undo2,
  person: UserRound, addPerson: UserRoundPlus, customers: Users, team: UsersRound, wallet: WalletCards, x: X, lock: Lock, mail: Mail, pin: MapPin, call: Phone, link: Link2,
};
export type IconName = keyof typeof icons;

/** Icons always sit beside a word, so screen readers skip them. */
export function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  const C = icons[name];
  return <C aria-hidden="true" className={`flex-none ${className}`} strokeWidth={2.25} />;
}
