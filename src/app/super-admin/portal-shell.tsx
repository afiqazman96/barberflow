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
  Menu,
} from "lucide-react";
import { AppShell, Sidebar, UserChip } from "@/components/layout/app-shell";
import { BottomNav } from "@/components/layout/bottom-nav";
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

const navItems = [
  { href: "/super-admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/super-admin/tenant", label: "Tenants", icon: Building2 },
  { href: "/super-admin/subscription", label: "Subscription", icon: CreditCard },
  { href: "/super-admin/invoices", label: "Invoices", icon: Receipt },
  { href: "/super-admin/packages", label: "Packages", icon: Package },
  { href: "/super-admin/features", label: "Features", icon: ToggleLeft },
  { href: "/super-admin/support", label: "Support", icon: HeadphonesIcon },
];

const bottomNavItems = [
  { href: "/super-admin/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/super-admin/tenant", label: "Tenants", icon: Building2 },
  { href: "/super-admin/subscription", label: "Plans", icon: CreditCard },
  { href: "/super-admin/support", label: "Support", icon: HeadphonesIcon },
  { label: "Menu", icon: Menu, action: "menu" as const },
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
      sidebar={
        <Sidebar
          title="BarberFlow"
          subtitle="Platform"
          items={navItems}
          footerLabel="Sign out"
        />
      }
      bottomNav={<BottomNav items={bottomNavItems} />}
      headerExtra={{
        bell: <OpenTicketsBell />,
        userChip: <UserChip name={session.name} role="Platform Admin" />,
      }}
    >
      {children}
    </AppShell>
  );
}
