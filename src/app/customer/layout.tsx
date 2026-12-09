"use client";

import { CalendarClock, Home, Ticket, User } from "lucide-react";
import { FloatingNav } from "@/components/layout/floating-nav";
import { QueueSync } from "@/components/domain/queue-sync";
import { PageTransition } from "@/components/layout/page-transition";

const navItems = [
  { href: "/customer/home", label: "Home", icon: Home },
  { href: "/customer/booking", label: "Book", icon: CalendarClock },
  { href: "/customer/tracking", label: "Queue", icon: Ticket },
  { href: "/customer/profile", label: "Profile", icon: User },
];

export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="app-bg min-h-dvh">
      <QueueSync scope="public" bookings />
      <main className="mx-auto max-w-lg px-4 pb-24 pt-6 safe-top">
        <PageTransition>{children}</PageTransition>
      </main>
      <FloatingNav items={navItems} />
    </div>
  );
}
