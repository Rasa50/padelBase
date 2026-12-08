import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import DashboardShell from "@/components/DashboardShell";

export const dynamic = "force-dynamic";

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "owner") redirect(user.role === "user" ? "/app" : "/admin");
  return (
    <DashboardShell user={user} title="Dashboard Owner" subtitle="Analisis bisnis & pengaturan venue">
      {children}
    </DashboardShell>
  );
}
