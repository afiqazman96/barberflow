"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  Bell,
  LayoutDashboard,
  Building2,
  CreditCard,
  Package,
  Receipt,
  ToggleLeft,
  HeadphonesIcon,
  Users,
} from "lucide-react";
import { AppShell, BrandMark, UserChip } from "@/components/layout/app-shell";
import { ClusterDock, type NavCluster } from "@/components/layout/cluster-dock";
import { useSession } from "@/components/auth/session-provider";
import { usePlatformStore } from "@/lib/store/platform-store";

/**
 * A lightweight stand-in for the tenant-side `<NotificationBell>` — super
 * admins don't get generated Notification rows (those are tenant concerns),
 * so this just surfaces the open-ticket count the platform store already
 * computes, and links straight to the real Support inbox.
 */
function OpenTicketsBell() {
  const openCount = usePlatformStore((s) => s.openTicketCount());
  return (
    <Link
      href="/super-admin/support"
      aria-label="Open tickets"
      className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)] transition hover:text-[var(--text)]"
    >
      <Bell className="h-4.5 w-4.5" />
      {openCount > 0 && (
        <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[var(--danger)]" />
      )}
    </Link>
  );
}

// Dashboard/Tenants/Subscription/Invoices/Support are single-item
// clusters; Packages + Features share one "Plans" cluster (closely related
// platform-config concerns) so the dock stays at 6 bubbles instead of 7.
const clusters: NavCluster[] = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, items: [{ href: "/super-admin/dashboard", label: "Dashboard", icon: LayoutDashboard }] },
  { key: "tenants", label: "Tenants", icon: Building2, items: [{ href: "/super-admin/tenant", label: "Tenants", icon: Building2 }] },
  { key: "subscription", label: "Subscription", icon: CreditCard, items: [{ href: "/super-admin/subscription", label: "Subscription", icon: CreditCard }] },
  { key: "invoices", label: "Invoices", icon: Receipt, items: [{ href: "/super-admin/invoices", label: "Invoices", icon: Receipt }] },
  {
    key: "plans",
    label: "Plans",
    icon: Package,
    items: [
      { href: "/super-admin/packages", label: "Packages", icon: Package },
      { href: "/super-admin/features", label: "Features", icon: ToggleLeft },
    ],
  },
  { key: "support", label: "Support", icon: HeadphonesIcon, items: [{ href: "/super-admin/support", label: "Support", icon: HeadphonesIcon }] },
  { key: "admins", label: "Admins", icon: Users, items: [{ href: "/super-admin/admins", label: "Admins", icon: Users }] },
];

export function PortalShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const refresh = usePlatformStore((s) => s.refresh);
  const session = useSession();
  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <AppShell
      sidebar={null}
      bottomNav={<ClusterDock clusters={clusters} />}
      headerExtra={{
        brand: <BrandMark title="BarberFlow" subtitle="Platform" />,
        bell: <OpenTicketsBell />,
        userChip: <UserChip name={session.name} role="Platform Admin" />,
      }}
    >
      {children}
    </AppShell>
  );
}
