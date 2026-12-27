"use client";

import {
  Home,
  ListOrdered,
  CalendarDays,
  ShoppingCart,
  UserCog,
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
import { ClusterDock, type NavCluster } from "@/components/layout/cluster-dock";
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

// The dock's five task clusters — every nav item sits in exactly one, so
// nothing is hidden behind a "more" overflow the way the old six-slot dock
// needed for the remaining 7 of 13 items.
const CLUSTER_HREFS: { key: string; label: string; icon: NavCluster["icon"]; hrefs: string[] }[] = [
  { key: "today", label: "Today", icon: Home, hrefs: ["/owner/dashboard", "/owner/queue", "/owner/appointment"] },
  { key: "money", label: "Money", icon: ShoppingCart, hrefs: ["/owner/pos", "/owner/billing", "/owner/commission"] },
  { key: "people", label: "People", icon: Users, hrefs: ["/owner/staff", "/owner/roster", "/owner/customer"] },
  { key: "catalog", label: "Catalog", icon: Package, hrefs: ["/owner/inventory", "/owner/reports"] },
  { key: "setup", label: "Setup", icon: Settings, hrefs: ["/owner/settings", "/owner/support"] },
];

function useOwnerClusters(items: typeof navItems): NavCluster[] {
  const byHref = new Map(items.map((item) => [item.href, item]));
  return CLUSTER_HREFS.map((cluster) => ({
    key: cluster.key,
    label: cluster.label,
    icon: cluster.icon,
    items: cluster.hrefs.map((href) => byHref.get(href)).filter((x): x is (typeof items)[number] => !!x),
  })).filter((cluster) => cluster.items.length > 0);
}

const BRANCH_STATUS_STYLE: Record<string, { label: string; fill: string }> = {
  open: { label: "Open", fill: "bg-[var(--gold)] text-[var(--on-gold)]" },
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
    <div
      className={cn(
        "hidden min-w-0 shrink-0 items-center gap-2",
        // With something to switch between, `BranchBar` takes over below `lg`.
        branches.length > 1 ? "lg:flex" : "sm:flex",
      )}
    >
      {branches.length > 1 ? (
        <div className="flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] py-1.5 pl-3 pr-2 text-sm font-medium text-[var(--text)] shadow-[var(--shadow-soft)]">
          <Building2 className="h-3.5 w-3.5 shrink-0 text-[var(--text-faint)]" />
          <Select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="h-auto w-auto max-w-[9rem] gap-1 border-0 bg-transparent p-0 text-sm font-medium text-[var(--text)] focus:ring-0 xl:max-w-[13rem] [&>span]:truncate"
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

/** The same switcher on phones and tablets, where the header has no room for it. */
function BranchBar() {
  const branches = useAppStore((s) => s.branches);
  const branchId = useAppStore((s) => s.branchId);
  const setBranchId = useAppStore((s) => s.setBranchId);
  if (branches.length < 2) return null;
  const status = branches.find((b) => b.id === branchId)?.status ?? "open";
  const style = BRANCH_STATUS_STYLE[status] ?? BRANCH_STATUS_STYLE.open;

  return (
    <div className="flex items-center gap-2 border-b border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-1.5 md:px-6 lg:hidden">
      <Building2 className="h-4 w-4 shrink-0 text-[var(--text-faint)]" />
      <Select
        value={branchId}
        onChange={(e) => setBranchId(e.target.value)}
        className="h-11 min-w-0 flex-1 border-0 bg-transparent px-0 text-sm font-semibold text-[var(--text)] focus:ring-0 [&>span]:truncate"
        aria-label="Switch branch"
      >
        {branches.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </Select>
      <span className={cn("shrink-0 rounded-full px-3 py-1 text-xs font-semibold", style.fill)}>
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
  const clusters = useOwnerClusters(gatedNavItems);
  const session = useSession();

  return (
    <AppShell
      sidebar={null}
      bottomNav={<ClusterDock clusters={clusters} />}
      headerExtra={{
        brand: (
          <BrandMark title={business.name} subtitle="Barber Shop Management" logoUrl={business.logoUrl} />
        ),
        search: <HeaderSearch />,
        branch: <BranchSwitcher />,
        branchBar: <BranchBar />,
        bell: <NotificationBell variant="icon" />,
        userChip: <UserChip name={session.name} role="Owner" settingsHref="/owner/settings" />,
      }}
    >
      <QueueSync scope="staff" bookings />
      {children}
    </AppShell>
  );
}
