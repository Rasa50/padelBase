import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import DashboardShell from "@/components/DashboardShell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "user") redirect(user.role === "owner" ? "/owner" : "/admin");
  return (
    <DashboardShell user={user} title="Area Pemain" subtitle={`Halo, ${user.name.split(" ")[0]}!`}>
      {children}
    </DashboardShell>
  );
}
