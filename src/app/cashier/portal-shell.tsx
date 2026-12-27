"use client";

import {
  Home,
  CalendarDays,
  UserCircle,
  ShoppingCart,
  ListOrdered,
  HeadphonesIcon,
} from "lucide-react";
import { AppShell, BrandMark, UserChip } from "@/components/layout/app-shell";
import { ClusterDock, type NavCluster } from "@/components/layout/cluster-dock";
import { QueueSync } from "@/components/domain/queue-sync";
import { CashierShiftBanner } from "@/components/domain/cashier-shift";
import { NotificationBell } from "@/components/domain/notification-bell";
import { HeaderSearch } from "@/components/domain/header-search";
import { useSession } from "@/components/auth/session-provider";
import { useAppStore } from "@/lib/store/app-store";

// Six single-item clusters — flat dock, every destination always visible
// (no radial fan / overflow needed at this count).
const clusters: NavCluster[] = [
  { key: "dashboard", label: "Dashboard", icon: Home, items: [{ href: "/cashier/dashboard", label: "Dashboard", icon: Home }] },
  { key: "queue", label: "Queue", icon: ListOrdered, items: [{ href: "/cashier/queue", label: "Queue", icon: ListOrdered }] },
  { key: "booking", label: "Booking", icon: CalendarDays, items: [{ href: "/cashier/appointment", label: "Booking", icon: CalendarDays }] },
  { key: "customers", label: "Customers", icon: UserCircle, items: [{ href: "/cashier/customer", label: "Customers", icon: UserCircle }] },
  // Sell, Payment, Sales & Receipts and Cash Drawer are one POS workflow —
  // payment happens in a modal over the cart, and the rest are grouped as
  // tabs (see PosSubnav) instead of separate nav destinations.
  { key: "pos", label: "POS Sale", icon: ShoppingCart, items: [{ href: "/cashier/pos", label: "POS Sale", icon: ShoppingCart }] },
  { key: "support", label: "Support", icon: HeadphonesIcon, items: [{ href: "/cashier/support", label: "Support", icon: HeadphonesIcon }] },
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
        brand: <BrandMark title={business.name} subtitle="Cashier Portal" logoUrl={business.logoUrl} />,
        search: <HeaderSearch basePath="cashier" />,
        bell: <NotificationBell variant="icon" />,
        userChip: <UserChip name={session.name} role="Cashier" />,
      }}
    >
      <QueueSync scope="staff" bookings />
      <CashierShiftBanner />
      {children}
    </AppShell>
  );
}
