"use client";

import {
  LayoutDashboard,
  Scissors,
  Wallet,
  History,
  User,
} from "lucide-react";
import { AppShell, BrandMark, UserChip } from "@/components/layout/app-shell";
import { ClusterDock, type NavCluster } from "@/components/layout/cluster-dock";
import { QueueSync } from "@/components/domain/queue-sync";
import { NotificationBell } from "@/components/domain/notification-bell";
import { useSession } from "@/components/auth/session-provider";
import { useAppStore } from "@/lib/store/app-store";

// Five single-item clusters — flat dock, every destination always visible
// (same pattern as the cashier portal's six-item dock).
const clusters: NavCluster[] = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, items: [{ href: "/staff/dashboard", label: "Dashboard", icon: LayoutDashboard }] },
  { key: "current", label: "Current", icon: Scissors, items: [{ href: "/staff/current-service", label: "Current", icon: Scissors }] },
  { key: "commission", label: "Commission", icon: Wallet, items: [{ href: "/staff/commission", label: "Commission", icon: Wallet }] },
  { key: "history", label: "History", icon: History, items: [{ href: "/staff/history", label: "History", icon: History }] },
  { key: "profile", label: "Profile", icon: User, items: [{ href: "/staff/profile", label: "Profile", icon: User }] },
];

export function PortalShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const business = useAppStore((s) => s.businessProfile);
  const session = useSession();

  return (
    <AppShell
      sidebar={null}
      bottomNav={<ClusterDock clusters={clusters} />}
      headerExtra={{
        brand: <BrandMark title={business.name} subtitle="Staff Portal" logoUrl={business.logoUrl} />,
        bell: <NotificationBell variant="icon" />,
        userChip: <UserChip name={session.name} role="Barber" settingsHref="/staff/profile" />,
      }}
    >
      <QueueSync scope="staff" bookings />
      {children}
    </AppShell>
  );
}
