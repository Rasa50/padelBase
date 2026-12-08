import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getReceipt } from "@/lib/receipt";
import ReceiptView from "@/components/ReceiptView";

export const dynamic = "force-dynamic";

export default async function AdminReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const receipt = getReceipt(Number(id), user.id, ["owner", "manager", "cashier", "super_admin"].includes(user.role));
  if (!receipt) notFound();
  return <ReceiptView receipt={receipt} bookingId={Number(id)} defaultEmail={user.email} showActions backHref="/admin/bookings" backLabel="Kembali ke Transaksi" />;
}
