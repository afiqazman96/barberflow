"use client";

import {
  Home,
  CalendarDays,
  CalendarPlus,
  UserCircle,
  ShoppingCart,
  ListOrdered,
  UserPlus,
  HeadphonesIcon,
} from "lucide-react";
import { AppShell, BrandMark, UserChip } from "@/components/layout/app-shell";
import { FloatingNav } from "@/components/layout/floating-nav";
import { QueueSync } from "@/components/domain/queue-sync";
import { CashierShiftBanner } from "@/components/domain/cashier-shift";
import { NotificationBell } from "@/components/domain/notification-bell";
import { HeaderSearch } from "@/components/domain/header-search";
import { useSession } from "@/components/auth/session-provider";
import { useAppStore } from "@/lib/store/app-store";

const navItems = [
  { href: "/cashier/dashboard", label: "Dashboard", icon: Home },
  { href: "/cashier/queue", label: "Queue", icon: ListOrdered },
  { href: "/cashier/appointment", label: "Booking", icon: CalendarDays },
  { href: "/cashier/customer", label: "Customers", icon: UserCircle },
  // Sell, Payment, Sales & Receipts and Cash Drawer are one POS workflow —
  // payment happens in a modal over the cart, and the rest are grouped as
  // tabs (see PosSubnav) instead of separate sidebar items.
  { href: "/cashier/pos", label: "POS Sale", icon: ShoppingCart },
  { href: "/cashier/support", label: "Support", icon: HeadphonesIcon },
];

// Four docked destinations split evenly either side of the centre button;
// POS and Support live behind the centre button's radial fan ("More" in
// there opens the rest).
const PRIMARY_NAV_HREFS = [
  "/cashier/dashboard",
  "/cashier/appointment",
  "/cashier/customer",
  "/cashier/queue",
];

const quickActions = [
  { href: "/cashier/appointment?new=1", label: "New Booking", icon: CalendarPlus },
  { href: "/cashier/queue?register=1", label: "Walk-in", icon: UserPlus },
  { href: "/cashier/pos", label: "POS Sale", icon: ShoppingCart },
  { href: "/cashier/queue", label: "Queue", icon: ListOrdered },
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
      bottomNav={
        <FloatingNav items={navItems} primary={PRIMARY_NAV_HREFS} quickActions={quickActions} />
      }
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
