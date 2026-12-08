import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, AlertCircle, CalendarDays, Clock } from "lucide-react";
import Logo from "@/components/Logo";
import HomeLink from "@/components/HomeLink";
import { readTicket } from "@/lib/ticket";
import { dateTimeWIB } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function TicketPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { ticket } = readTicket(token);
  if (!ticket) notFound();

  const used = ticket.status === "used";
  return (
    <main className="min-h-screen bg-cloud">
      <header className="bg-ink px-5 py-5 sm:px-8">
        <div className="mx-auto flex max-w-xl items-center justify-between">
          <Logo light />
          <HomeLink className="rounded-full border border-white/20 px-4 py-2 text-xs font-bold text-white sm:text-sm">Beranda</HomeLink>
        </div>
      </header>
      <div className="mx-auto max-w-xl px-4 py-10 sm:px-8">
        <div className="card overflow-hidden">
          <div className={`px-6 py-8 text-center text-white ${used ? "bg-slate" : "bg-gradient-to-br from-primary to-ink"}`}>
            {used ? <AlertCircle size={34} className="mx-auto" /> : <CheckCircle2 size={34} className="mx-auto" />}
            <h1 className="mt-4 font-display text-2xl font-bold">{used ? "Tiket Sudah Digunakan" : "E-Ticket PadelBase"}</h1>
            <p className="mt-1 text-sm text-white/70">{ticket.code}</p>
          </div>
          <div className="space-y-4 p-7 text-sm">
            <div className="flex justify-between gap-4"><span className="text-slate">Nama peserta</span><strong>{ticket.name}</strong></div>
            <div className="flex justify-between gap-4"><span className="text-slate">Tipe tiket</span><strong>{ticket.type}</strong></div>
            <div className="flex justify-between gap-4"><span className="text-slate">Event</span><strong className="text-right">{ticket.event}</strong></div>
            <div className="flex justify-between gap-4"><span className="text-slate">Status</span><strong>{used ? "SUDAH CHECK-IN" : "BELUM CHECK-IN"}</strong></div>
            {used && ticket.checkedInAt && <p className="flex items-center gap-2 rounded-2xl bg-cloud px-4 py-3 text-xs font-bold text-slate"><Clock size={15} /> Check-in: {dateTimeWIB(ticket.checkedInAt)}</p>}
            <p className="flex items-center gap-2 text-xs text-slate"><CalendarDays size={15} /> Tunjukkan QR tiket ini ke panitia saat check-in.</p>
            <Link href="/join" className="btn-outline w-full !min-h-[48px] !text-sm">Pantau Live Score</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
