export type Role = "user" | "cashier" | "manager" | "super_admin" | "owner";

export function roleHome(role: Role | string) {
  if (role === "owner") return "/owner";
  if (role === "cashier") return "/admin/cashier";
  if (role === "manager" || role === "super_admin") return "/admin";
  return "/app";
}
