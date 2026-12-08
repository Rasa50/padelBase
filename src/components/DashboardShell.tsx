"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, CalendarDays, History, UserRound, ClipboardList, Wallet,
  Settings2, LogOut, Menu, X, Activity, UsersRound, BarChart3, Home, Camera, QrCode, Banknote,
} from "lucide-react";
import Logo from "@/components/Logo";
import { roleLabel } from "@/lib/utils";
import { roleHome } from "@/lib/roles";

type User = { id: number; name: string; role: string; points: number };

const menus: Record<string, { href: string; label: string; icon: any }[]> = {
  user: [
    { href: "/app", label: "Beranda", icon: Home },
    { href: "/app/booking", label: "Booking", icon: CalendarDays },
    { href: "/app/bookings", label: "Riwayat", icon: History },
    { href: "/app/activity", label: "Activity", icon: Activity },
    { href: "/app/scoreboard", label: "Scoreboard", icon: ClipboardList },
    { href: "/app/photobooth", label: "Photobooth", icon: Camera },
    { href: "/app/clubs", label: "Club", icon: UsersRound },
    { href: "/app/profile", label: "Profil", icon: UserRound },
  ],
  cashier: [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { href: "/admin/cashier", label: "Kasir", icon: Banknote },
    { href: "/admin/scanner", label: "Scanner Tiket", icon: QrCode },
    { href: "/admin/data", label: "Data Bisnis", icon: Wallet },
    { href: "/admin/photobooth", label: "Photobooth", icon: Camera },
  ],
  manager: [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { href: "/admin/cashier", label: "Kasir", icon: Banknote },
    { href: "/admin/bookings", label: "Semua Booking", icon: ClipboardList },
    { href: "/admin/scanner", label: "Scanner Tiket", icon: QrCode },
    { href: "/admin/data", label: "Data Bisnis", icon: Wallet },
    { href: "/admin/photobooth", label: "Photobooth", icon: Camera },
  ],
  super_admin: [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { href: "/admin/cashier", label: "Kasir", icon: Banknote },
    { href: "/admin/bookings", label: "Semua Booking", icon: ClipboardList },
    { href: "/admin/scanner", label: "Scanner Tiket", icon: QrCode },
    { href: "/admin/photobooth", label: "Photobooth", icon: Camera },
  ],
  owner: [
    { href: "/owner", label: "Analitik", icon: BarChart3 },
    { href: "/owner/settings", label: "Pengaturan", icon: Settings2 },
  ],
};

export default function DashboardShell({
  user,
  title,
  subtitle,
  children,
}: {
  user: User;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const links = menus[user.role] ?? menus.user;

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-cloud lg:flex">
      {open && <button className="fixed inset-0 z-30 bg-ink/50 lg:hidden" onClick={() => setOpen(false)} aria-label="Tutup menu" />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[270px] flex-col bg-ink px-5 py-6 transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="mb-10 flex items-center justify-between">
          <Logo light href={roleHome(user.role)} />
          <button className="text-white/70 lg:hidden" onClick={() => setOpen(false)} aria-label="Tutup"><X size={22} /></button>
        </div>
        <nav className="flex-1 space-y-1">
          {links.map((link) => {
            const active = pathname === link.href;
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold transition ${active ? "bg-primary text-white" : "text-white/70 hover:bg-white/10 hover:text-white"}`}
              >
                <Icon size={19} />
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-full bg-accent font-display font-bold text-ink">
              {user.name.charAt(0)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white">{user.name}</p>
              <p className="text-xs text-white/60">{roleLabel[user.role]}</p>
            </div>
          </div>
          <button onClick={logout} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 py-2.5 text-xs font-bold text-white/80 hover:bg-white/20">
            <LogOut size={15} /> Keluar
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center gap-4 border-b border-mist bg-white/90 px-5 py-4 backdrop-blur sm:px-8">
          <button className="rounded-xl p-2 text-ink hover:bg-cloud lg:hidden" onClick={() => setOpen(true)} aria-label="Buka menu"><Menu size={22} /></button>
          <div className="min-w-0">
            <h1 className="truncate font-display text-xl font-bold sm:text-2xl">{title}</h1>
            {subtitle && <p className="truncate text-sm text-slate">{subtitle}</p>}
          </div>
          <div className="ml-auto flex items-center gap-3">
            {user.role === "user" && (
              <span className="hidden rounded-full bg-accent px-4 py-2 text-xs font-extrabold text-ink sm:inline">
                {user.points} poin
              </span>
            )}
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl p-5 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
