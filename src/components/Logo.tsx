import Link from "next/link";

export default function Logo({ light = false, compact = false, href = "/" }: { light?: boolean; compact?: boolean; href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5" aria-label="PadelBase beranda">
      <span className="relative grid h-10 w-10 place-items-center rounded-2xl bg-primary shadow-soft">
        <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="9" fill="#C6F432" />
          <path d="M7 12.5c3-3 5.5-2 8 .5s5 3.5 8 .5" stroke="#0B1F3A" strokeWidth="2" strokeLinecap="round" />
          <path d="M8.5 20.5c3-2 5.5-1.5 8 .5s5 2 7.5 0" stroke="#0B1F3A" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </span>
      {!compact && (
        <span className={`font-display text-xl font-bold tracking-tight ${light ? "text-white" : "text-ink"}`}>
          Padel<span className="text-accent">Base</span>
        </span>
      )}
    </Link>
  );
}
