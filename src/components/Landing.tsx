"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  CalendarCheck,
  Zap,
  ShieldCheck,
  Camera,
  Radio,
  Trophy,
  MapPin,
  Clock,
  Menu,
  X,
  Check,
  Star,
  Instagram,
  Sparkles,
  Play,
} from "lucide-react";
import Logo from "@/components/Logo";

type Venue = {
  courts: { name: string; description: string | null; surface: string }[];
  schedule: {
    day: number;
    open_time: string;
    close_time: string;
    active: number;
  }[];
  promos: { code: string; label: string; type: string; value: number }[];
  policies: any;
};

const dayNames = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

const features = [
  {
    icon: CalendarCheck,
    title: "Booking tanpa bentrok",
    desc: "Pilih tanggal, lapangan, dan jam. Jadwal terkunci otomatis saat checkout.",
  },
  {
    icon: Zap,
    title: "Cepat dari mana saja",
    desc: "Lewat HP saja. Pilih slot, bayar, lalu e-voucher dan QR langsung masuk ke akunmu.",
  },
  {
    icon: Radio,
    title: "Live score bareng teman",
    desc: "Host mencatat skor, teman memantau real-time lewat kode Join Party. Tanpa perlu jadi pemain.",
  },
  {
    icon: Camera,
    title: "Photobooth siap viral",
    desc: "Ambil 1-3 foto berurutan langsung dari kamera, atur timer opsional, pilih frame, lalu bagikan strip-nya ke sosial media.",
  },
  {
    icon: Trophy,
    title: "Club & leaderboard",
    desc: "Gabung komunitas, ikut jadwal main bareng, dan naik peringkat di leaderboard club.",
  },
  {
    icon: ShieldCheck,
    title: "Kebijakan transparan",
    desc: "Aturan reschedule, pembatalan, dan refund tampil jelas sebelum kamu membayar.",
  },
];

const steps = [
  {
    n: "01",
    title: "Pilih jadwal",
    desc: "Tentukan tanggal, lapangan, dan slot jam yang tersedia.",
  },
  {
    n: "02",
    title: "Bayar",
    desc: "Bayar dengan QRIS, virtual account, atau e-wallet.",
  },
  {
    n: "03",
    title: "Main & bagikan",
    desc: "Catat skor, undang teman, dan unggah foto.",
  },
];

function CourtArt({ variant = 0 }: { variant?: number }) {
  const colors = [
    ["#1E6BFF", "#C6F432"],
    ["#0B1F3A", "#2ED8A3"],
    ["#FF6B2C", "#C6F432"],
  ][variant % 3];
  return (
    <div
      className="relative h-44 overflow-hidden rounded-[20px]"
      style={{
        background: `linear-gradient(135deg, ${colors[0]}, ${colors[1]})`,
      }}
    >
      <svg
        viewBox="0 0 320 176"
        className="absolute inset-0 h-full w-full opacity-70"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="46"
          y="24"
          width="228"
          height="128"
          rx="4"
          stroke="white"
          strokeWidth="2"
        />
        <path d="M160 24v128M46 88h228" stroke="white" strokeWidth="2" />
        <rect
          x="100"
          y="60"
          width="120"
          height="56"
          stroke="white"
          strokeWidth="2"
        />
        <circle cx="160" cy="88" r="5" fill="white" />
      </svg>
      <div className="absolute -bottom-8 -right-6 h-24 w-24 rounded-full border-[14px] border-white/20" />
    </div>
  );
}

export default function Landing() {
  const root = useRef<HTMLDivElement>(null);
  const [venue, setVenue] = useState<Venue | null>(null);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    fetch("/api/public/venue")
      .then((res) => res.json())
      .then(setVenue)
      .catch(() => {});
  }, []);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) {
      gsap.set(".reveal", { opacity: 1, y: 0 });
      return;
    }
    const ctx = gsap.context(() => {
      gsap.from(".hero-anim", {
        y: 34,
        opacity: 0,
        duration: 0.8,
        stagger: 0.1,
        ease: "power3.out",
        delay: 0.1,
      });
      gsap.from(".hero-card", {
        x: 50,
        opacity: 0,
        duration: 1,
        ease: "power3.out",
        delay: 0.35,
      });
      gsap.to(".parallax-ball", {
        y: -70,
        ease: "none",
        scrollTrigger: {
          trigger: ".hero",
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });
      gsap.utils.toArray<HTMLElement>(".reveal").forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 28 },
          {
            opacity: 1,
            y: 0,
            duration: 0.7,
            ease: "power2.out",
            scrollTrigger: { trigger: el, start: "top 88%", once: true },
          },
        );
      });
    }, root);
    return () => ctx.revert();
  }, []);

  const bookHref = "/login";

  return (
    <div ref={root} className="overflow-hidden">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-ink/90 backdrop-blur-md">
        <div className="container-padel flex h-20 items-center justify-between">
          <Logo light />
          <nav className="hidden items-center gap-1 lg:flex">
            {[
              ["#keunggulan", "Keunggulan"],
              ["#lapangan", "Lapangan"],
              ["#harga", "Harga"],
              ["#activity", "Activity"],
              ["#club", "Club"],
              ["#lokasi", "Lokasi"],
            ].map(([href, label]) => (
              <a key={href} href={href} className="nav-link">
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="hidden rounded-full px-5 py-2.5 text-sm font-bold text-white hover:bg-white/10 sm:inline"
            >
              Masuk
            </Link>
            <Link
              href={bookHref}
              className="btn-accent !min-h-[44px] !px-5 !text-sm"
            >
              Booking Sekarang
            </Link>
            <button
              className="ml-1 rounded-xl p-2 text-white lg:hidden"
              onClick={() => setMenu(!menu)}
              aria-label="Menu"
            >
              {menu ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>
        {menu && (
          <div className="mx-5 rounded-2xl bg-white p-3 shadow-lift lg:hidden">
            {[
              ["#keunggulan", "Keunggulan"],
              ["#lapangan", "Lapangan"],
              ["#harga", "Harga"],
              ["#activity", "Activity"],
              ["#club", "Club"],
              ["#lokasi", "Lokasi"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                onClick={() => setMenu(false)}
                className="block rounded-xl px-4 py-3 text-sm font-bold text-ink hover:bg-cloud"
              >
                {label}
              </a>
            ))}
            <Link
              href="/login"
              onClick={() => setMenu(false)}
              className="block rounded-xl px-4 py-3 text-sm font-bold text-primary"
            >
              Masuk
            </Link>
          </div>
        )}
      </header>

      <section className="hero relative overflow-hidden bg-ink pb-28 pt-32 text-white sm:pb-36 sm:pt-40">
        <div className="absolute inset-0 opacity-[0.08]" aria-hidden="true">
          <svg width="100%" height="100%">
            <defs>
              <pattern
                id="lines"
                width="90"
                height="90"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M90 0H0v90"
                  fill="none"
                  stroke="white"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#lines)" />
          </svg>
        </div>
        <div
          className="parallax-ball absolute -right-16 top-24 h-72 w-72 rounded-full bg-primary/25 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="parallax-ball absolute -left-20 bottom-0 h-64 w-64 rounded-full bg-accent/15 blur-3xl"
          aria-hidden="true"
        />
        <div className="container-padel relative grid items-center gap-14 lg:grid-cols-2">
          <div>
            <span className="hero-anim chip bg-white/10 text-accent ring-1 ring-white/15">
              <Sparkles size={14} /> Satu venue, semua kebutuhan padelmu
            </span>
            <h1 className="hero-anim mt-6 font-display text-[44px] font-bold leading-[1.05] sm:text-6xl lg:text-[68px]">
              Booking lapangan,
              <br />
              main lebih <span className="text-accent">seru.</span>
            </h1>
            <p className="hero-anim mt-6 max-w-lg text-base leading-relaxed text-white/70 sm:text-lg">
              Pilih jadwal tanpa bentrok, catat skor pertandingan, ajak teman
              pantau live score, dan buat photobooth langsung dari kamera.
            </p>
            <div className="hero-anim mt-9 flex flex-wrap gap-3">
              <Link href={bookHref} className="btn-accent">
                Booking Sekarang <ArrowRight size={18} />
              </Link>
              <a
                href="#activity"
                className="btn border-2 border-white/25 text-white hover:bg-white/10"
              >
                <Play size={16} /> Lihat Activity
              </a>
            </div>
            <div className="hero-anim mt-10 flex flex-wrap gap-8">
              {[
                ["3", "Lapangan aktif"],
                ["0", "Double-booking"],
                ["20 dtk", "Kode party"],
              ].map(([n, l]) => (
                <div key={l}>
                  <p className="font-display text-2xl font-bold text-accent">
                    {n}
                  </p>
                  <p className="text-xs text-white/60">{l}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="hero-card relative mx-auto w-full max-w-md">
            <div
              className="ball-float absolute -left-6 -top-8 z-10 h-16 w-16 rounded-full bg-accent shadow-lift"
              aria-hidden="true"
            >
              <svg viewBox="0 0 64 64" className="h-full w-full" fill="none">
                <path
                  d="M12 24c8-8 14-5 20 1s12 9 20 1"
                  stroke="#0B1F3A"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <path
                  d="M14 40c8-5 14-4 20 2s12 5 18 0"
                  stroke="#0B1F3A"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="card rotate-[2deg] border-0 p-5 shadow-lift">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="font-display text-lg font-bold">Live Match</p>
                  <p className="text-xs text-slate">Court 2 · Minggu, 16.00</p>
                </div>
                <span className="chip bg-success/15 text-[#0a7d5b]">
                  <span className="h-2 w-2 rounded-full bg-success" /> LIVE
                </span>
              </div>
              <CourtArt variant={1} />
              <div className="mt-4 space-y-2">
                {[
                  ["Tim A", "6", true],
                  ["Tim B", "4", false],
                ].map(([name, score, active]) => (
                  <div
                    key={String(name)}
                    className={`flex items-center justify-between rounded-2xl px-4 py-3 ${active ? "bg-primary text-white" : "bg-cloud"}`}
                  >
                    <span className="font-bold">{name}</span>
                    <span
                      className={`font-display text-2xl font-bold tabular ${active ? "text-accent" : "text-ink"}`}
                    >
                      {score}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between text-xs text-slate">
                <span>Set 1 · Game 4</span>
                <span>4 penonton terhubung</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        id="keunggulan"
        className="container-padel scroll-mt-20 py-20 sm:py-28"
      >
        <div className="reveal max-w-2xl">
          <span className="eyebrow">Kenapa PadelBase</span>
          <h2 className="section-title">
            Semua yang kamu butuhkan,{" "}
            <span className="text-primary">di satu tempat.</span>
          </h2>
          <p className="mt-4 text-slate">
            Dari sebelum booking sampai foto usai pertandingan—dirancang supaya
            main padel terasa mudah dan seru.
          </p>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="reveal card p-7 transition duration-300 hover:-translate-y-1 hover:shadow-lift"
              >
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                  <Icon size={24} />
                </div>
                <h3 className="mt-5 font-display text-xl font-bold">
                  {f.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate">
                  {f.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section id="lapangan" className="scroll-mt-20 bg-white py-20 sm:py-28">
        <div className="container-padel">
          <div className="reveal flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <span className="eyebrow">Lapangan & Fasilitas</span>
              <h2 className="section-title">
                Tiga lapangan,{" "}
                <span className="text-primary">satu standar nyaman.</span>
              </h2>
            </div>
            <p className="max-w-sm text-sm text-slate">
              Permukaan sintetis berkualitas, pencahayaan LED, dan area tunggu
              yang lega.
            </p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {(
              venue?.courts ?? [
                {
                  name: "Court 1",
                  description: "Lapangan utama dengan pencahayaan LED",
                  surface: "Sintetis",
                },
                {
                  name: "Court 2",
                  description: "Lapangan kompetisi standar",
                  surface: "Sintetis",
                },
                {
                  name: "Court 3",
                  description: "Lapangan santai untuk pemula",
                  surface: "Sintetis",
                },
              ]
            ).map((court, i) => (
              <div key={court.name} className="reveal card overflow-hidden">
                <CourtArt variant={i} />
                <div className="p-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl font-bold">
                      {court.name}
                    </h3>
                    <span className="chip bg-cloud text-slate">
                      {court.surface}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate">{court.description}</p>
                  <Link
                    href="/login"
                    className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-primary hover:gap-3 transition-all"
                  >
                    Lihat jadwal <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="harga"
        className="container-padel scroll-mt-20 py-20 sm:py-28"
      >
        <div className="reveal text-center">
          <span className="eyebrow">Harga & Promo</span>
          <h2 className="section-title">
            Harga jujur, <span className="text-primary">promo tiap hari.</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-slate">
            Pakai kode promo atau poin member untuk hemat lebih banyak.
          </p>
        </div>
        <div className="mx-auto mt-12 grid max-w-4xl gap-5 md:grid-cols-3">
          {[
            {
              name: "Jam Sepi",
              time: "06.00 – 15.00",
              price: "Rp90rb",
              note: "Weekday",
              highlight: false,
            },
            {
              name: "Jam Sibuk",
              time: "15.00 – 23.00",
              price: "Rp150rb",
              note: "Weekday",
              highlight: true,
            },
            {
              name: "Weekend",
              time: "06.00 – 23.00",
              price: "Rp170rb",
              note: "Sabtu & Minggu",
              highlight: false,
            },
          ].map((p) => (
            <div
              key={p.name}
              className={`reveal card relative p-7 ${p.highlight ? "ring-2 ring-primary" : ""}`}
            >
              {p.highlight && (
                <span className="absolute -top-3 left-7 rounded-full bg-primary px-3 py-1 text-[11px] font-extrabold text-white">
                  PALING DIMINATI
                </span>
              )}
              <p className="text-sm font-bold text-slate">{p.name}</p>
              <p className="mt-1 text-xs text-slate">
                {p.time} · {p.note}
              </p>
              <p className="mt-5 font-display text-4xl font-bold">
                {p.price}
                <span className="text-sm font-semibold text-slate">/jam</span>
              </p>
              <Link
                href="/login"
                className={`mt-6 block w-full rounded-full py-3 text-center text-sm font-bold ${p.highlight ? "bg-primary text-white" : "bg-cloud text-ink hover:bg-mist"}`}
              >
                Booking
              </Link>
            </div>
          ))}
        </div>
        <div className="mx-auto mt-8 flex max-w-4xl flex-wrap justify-center gap-3">
          {(
            venue?.promos ?? [
              { code: "PADEL10", label: "Diskon 10%" },
              { code: "SIANG25", label: "Diskon Rp25rb" },
            ]
          ).map((promo) => (
            <div
              key={promo.code}
              className="reveal flex items-center gap-3 rounded-2xl border border-dashed border-energy bg-energy/5 px-5 py-3"
            >
              <span className="chip bg-energy text-white">{promo.code}</span>
              <span className="text-sm font-bold text-ink">{promo.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="cara" className="bg-ink py-20 text-white sm:py-28">
        <div className="container-padel">
          <div className="reveal text-center">
            <span className="eyebrow">Cara Booking</span>
            <h2 className="section-title">
              Tiga langkah, <span className="text-accent">langsung main.</span>
            </h2>
          </div>
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {steps.map((s, i) => (
              <div
                key={s.n}
                className="reveal relative rounded-[24px] border border-white/10 bg-white/5 p-8"
              >
                <span className="font-display text-5xl font-bold text-accent/80">
                  {s.n}
                </span>
                <h3 className="mt-4 font-display text-xl font-bold">
                  {s.title}
                </h3>
                <p className="mt-2 text-sm text-white/60">{s.desc}</p>
                {i < 2 && (
                  <ArrowRight className="absolute -right-4 top-1/2 hidden h-7 w-7 text-accent md:block" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="activity"
        className="container-padel scroll-mt-20 py-20 sm:py-28"
      >
        <div className="reveal max-w-2xl">
          <span className="eyebrow">Activity</span>
          <h2 className="section-title">
            Pertandingan tidak berhenti{" "}
            <span className="text-primary">di lapangan.</span>
          </h2>
          <p className="mt-4 text-slate">
            Scoreboard interaktif untuk host, live score untuk teman, dan
            photobooth yang siap jadi konten.
          </p>
        </div>
        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <div className="reveal card overflow-hidden">
            <div className="flex items-center gap-2 border-b border-mist px-6 py-4">
              <span className="h-3 w-3 rounded-full bg-danger" />
              <span className="h-3 w-3 rounded-full bg-warning" />
              <span className="h-3 w-3 rounded-full bg-success" />
              <span className="ml-3 text-xs font-bold text-slate">
                Scoreboard Host
              </span>
            </div>
            <div className="bg-ink p-6">
              <div className="grid grid-cols-2 gap-3">
                {[
                  ["Tim A", "5", "2", true],
                  ["Tim B", "3", "1", false],
                ].map(([n, pts, game, active]) => (
                  <div
                    key={String(n)}
                    className={`rounded-2xl p-5 text-center ${active ? "bg-primary" : "bg-white/10"}`}
                  >
                    <p className="text-sm font-bold text-white">{n}</p>
                    <p
                      className={`font-display text-5xl font-bold tabular ${active ? "text-accent" : "text-white"}`}
                    >
                      {pts}
                    </p>
                    <p className="mt-1 text-xs text-white/60">
                      Game {game} · Set 1
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex justify-center gap-2">
                <span className="rounded-full bg-white/10 px-4 py-2 text-xs text-white/60">
                  Undo
                </span>
                <span className="rounded-full bg-white/10 px-4 py-2 text-xs text-white/60">
                  Redo
                </span>
                <span className="rounded-full bg-accent px-4 py-2 text-xs font-bold text-ink">
                  Selesaikan
                </span>
              </div>
            </div>
          </div>
          <div className="reveal card overflow-hidden p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-display text-lg font-bold">Photobooth</p>
                <p className="text-xs text-slate">
                  Beberapa foto dari kamera langsung
                </p>
              </div>
              <Instagram size={22} className="text-energy" />
            </div>
            <div className="relative mx-auto mt-5 aspect-[4/5] w-full max-w-[280px] overflow-hidden rounded-[20px] bg-gradient-to-br from-primary via-ink to-energy">
              <div className="absolute inset-0 opacity-30" aria-hidden="true">
                <svg width="100%" height="100%">
                  <circle
                    cx="140"
                    cy="170"
                    r="90"
                    fill="none"
                    stroke="white"
                    strokeWidth="2"
                  />
                  <path
                    d="M20 220h240M20 100h240"
                    stroke="white"
                    strokeWidth="2"
                  />
                </svg>
              </div>
              <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-ink/80 to-transparent p-5">
                <p className="text-xs font-bold uppercase tracking-widest text-accent">
                  Match Day
                </p>
                <p className="font-display text-2xl font-bold text-white">
                  PadelBase
                </p>
              </div>
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink to-transparent p-5 text-white">
                <p className="font-display text-4xl font-bold text-accent tabular">
                  6 – 4
                </p>
                <p className="text-xs">Rani & Budi vs Dimas & Andi</p>
                <p className="text-[11px] text-white/60">
                  Court 2 · 21 Nov 2026
                </p>
              </div>
            </div>
            <Link href="/join" className="btn-outline mt-5 w-full !text-sm">
              Coba Live Score
            </Link>
          </div>
        </div>
      </section>

      <section id="club" className="scroll-mt-20 bg-white py-20 sm:py-28">
        <div className="container-padel grid items-center gap-12 lg:grid-cols-2">
          <div className="reveal">
            <span className="eyebrow">Club & Komunitas</span>
            <h2 className="section-title">
              Main bareng,{" "}
              <span className="text-primary">naik level bersama.</span>
            </h2>
            <p className="mt-4 text-slate">
              Buat atau gabung club, temukan jadwal main bareng, dan lihat siapa
              yang paling konsisten di leaderboard.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate">
              {[
                "Leaderboard mingguan, bulanan, dan all-time",
                "Jadwal main bareng dari pengurus club",
              ].map((t) => (
                <li key={t} className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-success/15 text-[#0a7d5b]">
                    <Check size={13} />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
            <Link href="/app/clubs" className="btn-primary mt-8">
              Jelajahi Club <ArrowRight size={17} />
            </Link>
          </div>
          <div className="reveal space-y-4">
            {[
              {
                name: "Padel Sore Crew",
                members: 18,
                schedule: "Selasa & Kamis · 17.00",
                win: "68%",
                color: "bg-primary",
              },
              {
                name: "Weekend Warriors",
                members: 24,
                schedule: "Sabtu · 08.00",
                win: "61%",
                color: "bg-energy",
              },
              {
                name: "Pemula Bersatu",
                members: 31,
                schedule: "Minggu · 16.00",
                win: "54%",
                color: "bg-success",
              },
            ].map((c) => (
              <div key={c.name} className="card flex items-center gap-4 p-5">
                <div
                  className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl font-display font-bold text-white ${c.color}`}
                >
                  {c.name.charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display font-bold">{c.name}</p>
                  <p className="truncate text-xs text-slate">
                    {c.schedule} · {c.members} anggota
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-lg font-bold text-primary tabular">
                    {c.win}
                  </p>
                  <p className="text-[10px] text-slate">Win rate</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="lokasi"
        className="container-padel scroll-mt-20 py-20 sm:py-28"
      >
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="reveal card overflow-hidden">
            <div
              className="relative h-64 bg-[#dce7f5]"
              aria-label="Peta lokasi venue"
            >
              <svg
                viewBox="0 0 600 260"
                className="h-full w-full"
                aria-hidden="true"
              >
                <rect width="600" height="260" fill="#e8eef7" />
                <path
                  d="M0 60h600M0 150h600M120 0v260M360 0v260"
                  stroke="#fff"
                  strokeWidth="18"
                />
                <path d="M0 210h600" stroke="#cfdced" strokeWidth="10" />
                <rect
                  x="150"
                  y="80"
                  width="180"
                  height="50"
                  rx="6"
                  fill="#d3dfd0"
                />
                <rect
                  x="390"
                  y="170"
                  width="120"
                  height="40"
                  rx="6"
                  fill="#d3dfd0"
                />
                <circle cx="300" cy="130" r="26" fill="#1E6BFF" opacity="0.2" />
                <path
                  d="M300 108c-9 0-16 7-16 16 0 12 16 26 16 26s16-14 16-26c0-9-7-16-16-16z"
                  fill="#1E6BFF"
                />
                <circle cx="300" cy="124" r="6" fill="white" />
              </svg>
            </div>
            <div className="p-6">
              <p className="flex items-center gap-2 font-display text-lg font-bold">
                <MapPin size={20} className="text-primary" /> PadelBase Court
              </p>
              <p className="mt-1 text-sm text-slate">
                Jl. Olahraga No. 88, Jakarta Selatan · 5 menit dari stasiun
                terdekat
              </p>
            </div>
          </div>
          <div className="reveal space-y-6">
            <div className="card p-6">
              <p className="flex items-center gap-2 font-display text-lg font-bold">
                <Clock size={20} className="text-primary" /> Jam Operasional
              </p>
              <div className="mt-4 space-y-2">
                {(
                  venue?.schedule ??
                  [1, 2, 3, 4, 5, 6, 0].map((d) => ({
                    day: d,
                    open_time: d === 0 ? "08:00" : "06:00",
                    close_time: "23:00",
                    active: 1,
                  }))
                ).map((s) => (
                  <div
                    key={s.day}
                    className="flex items-center justify-between border-b border-mist pb-2 text-sm last:border-0"
                  >
                    <span className="font-bold">{dayNames[s.day]}</span>
                    <span className={s.active ? "text-slate" : "text-danger"}>
                      {s.active ? `${s.open_time} – ${s.close_time}` : "Tutup"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="card p-6">
              <p className="flex items-center gap-2 font-display text-lg font-bold">
                <ShieldCheck size={20} className="text-primary" /> Ringkasan
                Kebijakan
              </p>
              <div className="mt-4 grid gap-3 text-sm text-slate sm:grid-cols-2">
                <div className="rounded-2xl bg-cloud p-4">
                  <p className="font-bold text-ink">Reschedule</p>
                  <p className="text-xs">
                    Maks. H-24 jam, gratis, 2 kali per booking.
                  </p>
                </div>
                <div className="rounded-2xl bg-cloud p-4">
                  <p className="font-bold text-ink">Pembatalan</p>
                  <p className="text-xs">
                    Refund 100% (H-24), 50% (H-12), kredit venue.
                  </p>
                </div>
                <div className="rounded-2xl bg-cloud p-4">
                  <p className="font-bold text-ink">Pembayaran</p>
                  <p className="text-xs">
                    Slot ditahan 15 menit saat checkout.
                  </p>
                </div>
                <div className="rounded-2xl bg-cloud p-4">
                  <p className="font-bold text-ink">Party</p>
                  <p className="text-xs">
                    Kode berlaku 20 menit untuk bergabung.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container-padel pb-20 sm:pb-28">
        <div className="reveal relative overflow-hidden rounded-[32px] bg-gradient-to-br from-primary to-ink px-8 py-14 text-center text-white sm:px-16 sm:py-20">
          <div
            className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-accent/20 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative">
            <span className="eyebrow !bg-accent">Yuk main!</span>
            <h2 className="mx-auto mt-4 max-w-2xl font-display text-3xl font-bold leading-tight sm:text-5xl">
              Slot terbaik biasanya cepat habis.
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-white/70">
              Ambil jadwalmu sekarang dan rasakan bedanya booking lewat
              PadelBase.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href={bookHref} className="btn-accent">
                Booking Sekarang <ArrowRight size={18} />
              </Link>
              <Link
                href="/login"
                className="btn border-2 border-white/30 text-white hover:bg-white/10"
              >
                Sudah punya akun? Masuk
              </Link>
            </div>
            <div className="mt-8 flex items-center justify-center gap-2 text-xs text-white/60">
              {[1, 2, 3, 4, 5].map((i) => (
                <Star key={i} size={14} className="fill-accent text-accent" />
              ))}
              <span className="ml-2">Dipercaya komunitas padel</span>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-ink py-12 text-white/70">
        <div className="container-padel grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo light />
            <p className="mt-4 max-w-xs text-sm">
              Platform satu venue untuk booking, aktivitas, dan komunitas padel
              yang lebih seru.
            </p>
          </div>
          <div>
            <p className="mb-3 font-display font-bold text-white">Jelajahi</p>
            <div className="space-y-2 text-sm">
              {[
                ["#lapangan", "Lapangan"],
                ["#harga", "Harga & Promo"],
                ["#activity", "Activity"],
                ["/leaderboard", "Leaderboard"],
                ["#club", "Club"],
              ].map(([h, l]) => (
                <a key={h} href={h} className="block hover:text-accent">
                  {l}
                </a>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-3 font-display font-bold text-white">Akun</p>
            <div className="space-y-2 text-sm">
              <Link href="/login" className="block hover:text-accent">
                Masuk
              </Link>
              <Link href="/register" className="block hover:text-accent">
                Daftar Pemain
              </Link>
              <Link href="/join" className="block hover:text-accent">
                Join Party
              </Link>
            </div>
          </div>
          <div>
            <p className="mb-3 font-display font-bold text-white">Kontak</p>
            <p className="text-sm">Jl. Olahraga No. 88, Jakarta Selatan</p>
            <p className="mt-1 text-sm">WA: 0812-0000-0001</p>
          </div>
        </div>
        <div className="container-padel mt-10 border-t border-white/10 pt-6 text-xs">
          © {new Date().getFullYear()} PadelBase. Dibuat untuk komunitas padel.
        </div>
      </footer>
    </div>
  );
}
