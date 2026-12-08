import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import DashboardShell from "@/components/DashboardShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "user") redirect("/app");
  if (user.role === "owner") redirect("/owner");
  return (
    <DashboardShell user={user} title="Dashboard Operasional" subtitle="Kelola booking, transaksi, dan data venue">
      {children}
    </DashboardShell>
  );
}
