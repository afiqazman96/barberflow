"use client";

import {
  LayoutDashboard,
  CalendarDays,
  UserCircle,
  ShoppingCart,
  ListOrdered,
  HeadphonesIcon,
} from "lucide-react";
import { AppShell, UserChip } from "@/components/layout/app-shell";
import { FloatingNav } from "@/components/layout/floating-nav";
import { QueueSync } from "@/components/domain/queue-sync";
import { CashierShiftBanner } from "@/components/domain/cashier-shift";
import { NotificationBell } from "@/components/domain/notification-bell";
import { useSession } from "@/components/auth/session-provider";
import { useAppStore } from "@/lib/store/app-store";

const navItems = [
  { href: "/cashier/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/cashier/queue", label: "Queue", icon: ListOrdered },
  { href: "/cashier/appointment", label: "Appointment", icon: CalendarDays },
  { href: "/cashier/customer", label: "Customer", icon: UserCircle },
  // Sell, Payment, Sales & Receipts and Cash Drawer are one POS workflow —
  // payment happens in a modal over the cart, and the rest are grouped as
  // tabs (see PosSubnav) instead of separate dock entries.
  { href: "/cashier/pos", label: "Point of Sale", icon: ShoppingCart },
  { href: "/cashier/support", label: "Support", icon: HeadphonesIcon },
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
      floatingNav={<FloatingNav items={navItems} />}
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
