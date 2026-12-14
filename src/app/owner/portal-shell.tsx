"use client";

import {
  Home,
  ListOrdered,
  CalendarDays,
  CalendarPlus,
  ShoppingCart,
  UserCog,
  UserPlus,
  Users,
  Percent,
  Package,
  BarChart3,
  CreditCard,
  Settings,
  Building2,
  CalendarClock,
  HeadphonesIcon,
} from "lucide-react";
import { AppShell, BrandMark, UserChip } from "@/components/layout/app-shell";
import { Select } from "@/components/ui/input";
import { FloatingNav } from "@/components/layout/floating-nav";
import { QueueSync } from "@/components/domain/queue-sync";
import { NotificationBell } from "@/components/domain/notification-bell";
import { HeaderSearch } from "@/components/domain/header-search";
import { useSession } from "@/components/auth/session-provider";
import { useAppStore } from "@/lib/store/app-store";
import { usePlatformStore } from "@/lib/store/platform-store";
import { cn } from "@/lib/utils";
import type { FeatureKey } from "@/lib/types";

// The signed-in owner's own tenant — `<SessionProvider>` loads it
// (`myTenant`/`myFeatures`) for every shop portal, this screen among them.

// Nav items whose visibility is gated by a package feature flag. Anything not
// listed here is always shown (core flows every package includes).
const FEATURE_GATED_HREFS: Record<string, FeatureKey> = {
  "/owner/commission": "commission",
  "/owner/inventory": "inventory",
};

function useGatedNavItems(items: typeof navItems) {
  const row = usePlatformStore((s) => s.myFeatures);
  return items.filter((item) => {
    const feature = FEATURE_GATED_HREFS[item.href];
    if (!feature) return true;
    return row?.[feature] ?? true;
  });
}

const navItems = [
  { href: "/owner/dashboard", label: "Dashboard", icon: Home },
  { href: "/owner/queue", label: "Queue", icon: ListOrdered },
  { href: "/owner/appointment", label: "Booking", icon: CalendarDays },
  // Sell, Sales & Receipts and Cash Drawer are one POS workflow — grouped
  // under this single entry as tabs (see PosSubnav) instead of three
  // separate sidebar items.
  { href: "/owner/pos", label: "POS Sale", icon: ShoppingCart },
  { href: "/owner/customer", label: "Customers", icon: Users },
  { href: "/owner/staff", label: "Staff", icon: UserCog },
  { href: "/owner/roster", label: "Roster", icon: CalendarClock },
  { href: "/owner/commission", label: "Commission", icon: Percent },
  { href: "/owner/inventory", label: "Inventory", icon: Package },
  { href: "/owner/reports", label: "Reports", icon: BarChart3 },
  { href: "/owner/billing", label: "Billing", icon: CreditCard },
  { href: "/owner/support", label: "Support", icon: HeadphonesIcon },
  { href: "/owner/settings", label: "Settings", icon: Settings },
];

// The dock's six primary destinations, either side of the centre button —
// Dashboard/Booking/Pelanggan to the left, Inventori/Laporan/Tetapan to the
// right. Queue, POS, and the rest live behind the centre button's radial
// fan ("Lagi" in there opens the rest), same as the reference layout.
const PRIMARY_NAV_HREFS = [
  "/owner/dashboard",
  "/owner/appointment",
  "/owner/customer",
  "/owner/inventory",
  "/owner/reports",
  "/owner/settings",
];

// The radial fan's quick actions — shortcuts that do something (open a
// create modal, or jump straight to a frequent workflow) rather than plain
// module navigation (that's what the dock itself and "Lagi" are for).
const quickActions = [
  { href: "/owner/appointment?new=1", label: "New Booking", icon: CalendarPlus },
  { href: "/owner/queue?register=1", label: "Walk-in", icon: UserPlus },
  { href: "/owner/pos", label: "POS Sale", icon: ShoppingCart },
  { href: "/owner/queue", label: "Queue", icon: ListOrdered },
];

const BRANCH_STATUS_STYLE: Record<string, { label: string; fill: string }> = {
  open: { label: "Open", fill: "bg-[var(--gold)] text-white" },
  busy: { label: "Busy", fill: "bg-[var(--warning)] text-white" },
  closed: { label: "Closed", fill: "bg-[var(--text-faint)] text-white" },
};

/**
 * An owner can have several branches; every screen underneath (Dashboard,
 * Queue, POS, Reports, Staff) is scoped to whichever one is active here. Now
 * a header pill (the sidebar it used to live in is gone) with the branch's
 * live open/busy/closed status — the same `Branch.status` field the
 * customer-facing shop page and TV display already read.
 */
function BranchSwitcher() {
  const branches = useAppStore((s) => s.branches);
  const branchId = useAppStore((s) => s.branchId);
  const setBranchId = useAppStore((s) => s.setBranchId);
  const branch = branches.find((b) => b.id === branchId);
  const style = BRANCH_STATUS_STYLE[branch?.status ?? "open"] ?? BRANCH_STATUS_STYLE.open;

  return (
    <div className="hidden min-w-0 shrink-0 items-center gap-2 sm:flex">
      {branches.length > 1 ? (
        <div className="flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] py-1.5 pl-3 pr-2 text-sm font-medium text-[var(--text)] shadow-[var(--shadow-soft)]">
          <Building2 className="h-3.5 w-3.5 shrink-0 text-[var(--text-faint)]" />
          <Select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="h-auto w-auto max-w-[9rem] gap-1 truncate border-0 bg-transparent p-0 text-sm font-medium text-[var(--text)] focus:ring-0"
            aria-label="Switch branch"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </div>
      ) : (
        <div className="flex items-center gap-1.5 truncate rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-sm font-medium text-[var(--text)] shadow-[var(--shadow-soft)]">
          <Building2 className="h-3.5 w-3.5 shrink-0 text-[var(--text-faint)]" />
          <span className="truncate">{branch?.name ?? "Branch"}</span>
        </div>
      )}
      <span className={cn("flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold", style.fill)}>
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-white" />
        {style.label}
      </span>
    </div>
  );
}

export function PortalShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const business = useAppStore((s) => s.businessProfile);
  const gatedNavItems = useGatedNavItems(navItems);
  const session = useSession();

  return (
    <AppShell
      sidebar={null}
      bottomNav={
        <FloatingNav items={gatedNavItems} primary={PRIMARY_NAV_HREFS} quickActions={quickActions} />
      }
      headerExtra={{
        brand: (
          <BrandMark title={business.name} subtitle="Barber Shop Management" logoUrl={business.logoUrl} />
        ),
        search: <HeaderSearch />,
        branch: <BranchSwitcher />,
        bell: <NotificationBell variant="icon" />,
        userChip: <UserChip name={session.name} role="Owner" settingsHref="/owner/settings" />,
      }}
    >
      <QueueSync scope="staff" bookings />
      {children}
    </AppShell>
  );
}
