import type { DepartmentRole } from "@/types/tms";

export function canViewExecutiveMetrics(role: DepartmentRole): boolean {
  return role === "admin" || role === "accounting";
}

/**
 * Centralized Route-level RBAC Policy (Single Source of Truth)
 * Used by AppShell Route Guard & ready to mirror in Supabase RLS / Next.js Middleware.
 */
export function canAccessPath(
  role: DepartmentRole,
  pathname: string
): boolean {
  if (pathname.startsWith("/track/")) {
    return true; // Public-style Customer Live Tracking link (read-only, zero internal cost)
  }
  if (role === "admin") return true;

  if (role === "driver") {
    return pathname === "/driver" || pathname.startsWith("/driver/");
  }

  if (pathname === "/") {
    return role === "dispatch" || role === "accounting" || role === "sales";
  }
  if (pathname.startsWith("/sales")) {
    return role === "sales" || role === "accounting";
  }
  if (pathname.startsWith("/fuel-pricing")) {
    return role === "sales" || role === "dispatch" || role === "fleet_fuel" || role === "accounting";
  }
  if (pathname.startsWith("/bookings")) {
    return role === "dispatch" || role === "accounting" || role === "sales";
  }
  if (
    pathname.startsWith("/dispatch") ||
    pathname.startsWith("/fleet") ||
    pathname.startsWith("/shore")
  ) {
    return role === "dispatch" || role === "fleet_fuel" || role === "accounting" || role === "sales";
  }
  if (pathname.startsWith("/print")) {
    return role === "dispatch" || role === "accounting" || role === "sales";
  }
  if (pathname.startsWith("/driver")) {
    return role === "dispatch";
  }
  if (pathname.startsWith("/history")) {
    return role === "dispatch" || role === "fleet_fuel" || role === "accounting" || role === "hr";
  }
  if (
    pathname.startsWith("/accounting") ||
    pathname.startsWith("/reports") ||
    pathname.startsWith("/daily-expenses")
  ) {
    return role === "accounting";
  }
  if (pathname.startsWith("/payroll")) {
    return role === "accounting" || role === "hr";
  }
  if (pathname.startsWith("/requests") || pathname.startsWith("/my-portal")) {
    return true; // All office roles (driver already returned early above)
  }
  if (pathname.startsWith("/it")) {
    return role === "it";
  }
  if (pathname.startsWith("/masters/drivers")) {
    return role === "hr" || role === "dispatch" || role === "accounting";
  }
  if (pathname.startsWith("/masters/vehicles") || pathname.startsWith("/masters/containers")) {
    return role === "fleet_fuel" || role === "dispatch" || role === "sales";
  }
  if (pathname.startsWith("/masters/customers")) {
    return role === "sales" || role === "accounting" || role === "dispatch";
  }
  if (
    pathname.startsWith("/masters/loading") ||
    pathname.startsWith("/masters/pickup") ||
    pathname.startsWith("/masters/returns")
  ) {
    return role === "dispatch" || role === "sales";
  }

  return false;
}
