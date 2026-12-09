"use client";

import {
  LayoutDashboard,
  ListOrdered,
  CalendarDays,
  ShoppingCart,
  UserCircle,
  Users,
  Percent,
  Package,
  BarChart3,
  CreditCard,
  Settings,
  Building2,
  ChevronDown,
  CalendarClock,
  HeadphonesIcon,
  HelpCircle,
} from "lucide-react";
import Link from "next/link";
import { AppShell, UserChip } from "@/components/layout/app-shell";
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
  { href: "/owner/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/owner/queue", label: "Queue", icon: ListOrdered },
  { href: "/owner/appointment", label: "Appointment", icon: CalendarDays },
  // Sell, Sales & Receipts and Cash Drawer are one POS workflow — grouped
  // under this single entry as tabs (see PosSubnav) instead of three
  // separate sidebar items.
  { href: "/owner/pos", label: "Point of Sale", icon: ShoppingCart },
  { href: "/owner/customer", label: "Customer", icon: UserCircle },
  { href: "/owner/staff", label: "Staff", icon: Users },
  { href: "/owner/roster", label: "Roster", icon: CalendarClock },
  { href: "/owner/commission", label: "Commission", icon: Percent },
  { href: "/owner/inventory", label: "Inventory", icon: Package },
  { href: "/owner/reports", label: "Reports", icon: BarChart3 },
  { href: "/owner/billing", label: "Billing", icon: CreditCard },
  { href: "/owner/support", label: "Support", icon: HeadphonesIcon },
  { href: "/owner/settings", label: "Settings", icon: Settings },
];

// The six most-used destinations, pinned either side of the centre dock
// button; everything else (Queue, POS, Staff, Roster, Commission, Billing,
// Support) is still reachable through the dock's expand panel.
const PRIMARY_NAV_HREFS = [
  "/owner/dashboard",
  "/owner/appointment",
  "/owner/customer",
  "/owner/inventory",
  "/owner/reports",
  "/owner/settings",
];

/**
 * An owner can have several branches; every screen underneath (Dashboard,
 * Queue, POS, Reports, Staff) is scoped to whichever one is active here.
 * Lives in the header now that there's no sidebar to hold it. With only one
 * branch this collapses to a plain label instead of an empty dropdown.
 */
function BranchSwitcher() {
  const branches = useAppStore((s) => s.branches);
  const branchId = useAppStore((s) => s.branchId);
  const setBranchId = useAppStore((s) => s.setBranchId);

  if (branches.length <= 1) {
    return (
      <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-[var(--hero-text-muted)]">
        <Building2 className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{branches[0]?.name ?? "Branch"}</span>
      </div>
    );
  }

  return (
    <div className="relative flex items-center">
      <Building2 className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--hero-text-muted)]" />
      <select
        value={branchId}
        onChange={(e) => setBranchId(e.target.value)}
        className="w-28 max-w-[40vw] appearance-none truncate rounded-full border border-white/10 bg-white/5 py-1.5 pl-8 pr-7 text-xs font-medium text-[var(--hero-text)] focus:outline-none sm:w-auto sm:max-w-none"
      >
        {branches.map((b) => (
          <option key={b.id} value={b.id} className="text-[var(--text)]">
            {b.name}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 h-3 w-3 text-[var(--hero-text-muted)]" />
    </div>
  );
}

const BRANCH_STATUS_STYLE: Record<string, { label: string; dot: string }> = {
  open: { label: "Open", dot: "bg-[var(--success)]" },
  busy: { label: "Busy", dot: "bg-[var(--warning)]" },
  closed: { label: "Closed", dot: "bg-[var(--text-faint)]" },
};

/** The active branch's live open/busy/closed state, next to the branch
 * switcher — same `Branch.status` field the customer-facing shop page and
 * TV display already read, just surfaced here too. */
function BranchStatusPill() {
  const branches = useAppStore((s) => s.branches);
  const branchId = useAppStore((s) => s.branchId);
  const branch = branches.find((b) => b.id === branchId);
  if (!branch) return null;

  const style = BRANCH_STATUS_STYLE[branch.status] ?? BRANCH_STATUS_STYLE.open;
  return (
    <div className="hidden shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-[var(--hero-text-muted)] sm:flex">
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", style.dot)} />
      <span>{style.label}</span>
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
      floatingNav={<FloatingNav items={gatedNavItems} primary={PRIMARY_NAV_HREFS} />}
      headerExtra={{
        logo: (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/10">
            {business.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={business.logoUrl} alt={business.name} className="h-full w-full object-cover" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/logo-mark.png" alt="BarberFlow" className="h-5 w-5 object-contain" />
            )}
          </div>
        ),
        branch: (
          <div className="flex min-w-0 items-center gap-2">
            <BranchSwitcher />
            <BranchStatusPill />
          </div>
        ),
        search: <HeaderSearch />,
        help: (
          <Link
            href="/owner/support"
            aria-label="Help & support"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)] transition hover:text-[var(--text)]"
          >
            <HelpCircle className="h-4.5 w-4.5" />
          </Link>
        ),
        bell: <NotificationBell variant="icon" />,
        userChip: <UserChip name={session.name} role="Owner" />,
      }}
    >
      <QueueSync scope="staff" bookings />
      {children}
    </AppShell>
  );
}
