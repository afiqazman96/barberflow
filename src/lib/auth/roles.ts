import type { StaffRole } from "@/generated/prisma/enums";
import type { UserRole } from "@/lib/types";

/**
 * The domain model and the UI name the same roles differently: Prisma has
 * `BARBER`, the app routes and store call it `staff`. These two functions are
 * the only place that gap is bridged — no `role === "BARBER"` comparisons
 * anywhere else.
 *
 * Pure and dependency-free so both Server Components and Client Components can
 * import them.
 */
export function appRoleFor(role: StaffRole): Exclude<UserRole, "super-admin" | "customer"> {
  switch (role) {
    case "OWNER":
      return "owner";
    case "CASHIER":
      return "cashier";
    case "BARBER":
      return "staff";
  }
}

/**
 * A BARBER always does barber work. An OWNER does too, but only once they've
 * opted in by taking a chair (`chairId` set via `assignStaffChair`) — the
 * one case this flips on is a solo owner with no hired staff. An OWNER with
 * no chair keeps today's behaviour exactly: full admin reach, zero barber
 * capability. Accepts both Prisma casing (`"BARBER"`/`"OWNER"`) and UI
 * casing (`"barber"`/`"owner"`) so every call site — server actions off raw
 * Prisma rows and client code off the `StaffMember` store — can use it.
 */
export function isActingBarber(staff: {
  role: StaffRole | "owner" | "cashier" | "barber";
  chairId: string | null;
}): boolean {
  return (
    staff.role === "BARBER" ||
    staff.role === "barber" ||
    ((staff.role === "OWNER" || staff.role === "owner") && staff.chairId !== null)
  );
}

/** Where a signed-in user lands after login, and where a wrong-portal visit is bounced to. */
export function homeRouteFor(role: UserRole): string {
  switch (role) {
    case "owner":
      return "/owner/dashboard";
    case "cashier":
      return "/cashier/dashboard";
    case "staff":
      return "/staff/dashboard";
    case "super-admin":
      return "/super-admin/dashboard";
    case "customer":
      return "/customer/home";
  }
}
