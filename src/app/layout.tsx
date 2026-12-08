import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://padelvenue.example.com"),
  title: {
    default: "PadelBase — Sewa Lapangan Padel & Komunitas",
    template: "%s | PadelBase",
  },
  description:
    "Booking lapangan padel cepat tanpa bentrok, catat pertandingan, live score bareng teman, dan bagikan hasil photobooth ke Instagram.",
  keywords: ["padel", "sewa lapangan padel", "booking padel", "jakarta", "komunitas padel"],
  openGraph: {
    title: "PadelBase — Main Padel Lebih Seru",
    description: "Booking lapangan, live score, dan photobooth dalam satu tempat.",
    locale: "id_ID",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0B1F3A",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
