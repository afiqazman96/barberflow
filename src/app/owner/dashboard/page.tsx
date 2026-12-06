"use client";

import { motion } from "framer-motion";
import {
  Users,
  ListOrdered,
  CalendarDays,
  Clock,
  TrendingUp,
} from "lucide-react";
import { Topbar } from "@/components/layout/app-shell";
import { PageTransition } from "@/components/layout/page-transition";
import { HeroStatCard } from "@/components/domain/hero-stat-card";
import { StatTile } from "@/components/domain/stat-tile";
import { StaffCard } from "@/components/domain/staff-card";
import { QuickActions } from "@/components/domain/quick-actions";
import { SalesChart } from "@/components/domain/charts";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useSession } from "@/components/auth/session-provider";
import { useAppStore } from "@/lib/store/app-store";
import { isActingBarber } from "@/lib/auth/roles";
import { topServices, weeklyTrend } from "@/lib/analytics";
import { useNow } from "@/hooks/use-now";
import { formatCurrency, todayIso } from "@/lib/utils";

function greeting(now: Date | null) {
  const hour = now?.getHours() ?? 12;
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function OwnerDashboardPage() {
  const session = useSession();
  const branchId = useAppStore((s) => s.branchId);
  const branches = useAppStore((s) => s.branches);
  const staffList = useAppStore((s) => s.staff);
  const CUSTOMERS = useAppStore((s) => s.customers);
  const allQueue = useAppStore((s) => s.queue);
  const allSales = useAppStore((s) => s.sales);
  const allBookings = useAppStore((s) => s.bookings);
  const staffStatuses = useAppStore((s) => s.staffStatuses);

  const branch = branches.find((b) => b.id === branchId);
  const queue = allQueue.filter((q) => q.branchId === branchId);
  const sales = allSales.filter((s) => s.branchId === branchId);
  const bookings = allBookings.filter((b) => b.branchId === branchId);

  const today = todayIso();
  const todaySalesList = sales.filter(
    (s) => !s.voided && s.createdAt.slice(0, 10) === today,
  );
  const todaySales = todaySalesList.reduce((sum, s) => sum + s.total, 0);
  const waiting = queue.filter((q) => q.status === "waiting").length;
  const todayBookings = bookings.filter((b) => b.date === today).length;
  const todayConfirmedBookings = bookings.filter(
    (b) => b.date === today && b.status === "confirmed",
  ).length;
  const avgWait =
    queue.filter((q) => q.status === "waiting").reduce((sum, q) => sum + q.estimatedWaitMins, 0) /
      Math.max(waiting, 1);
  // Anonymous walk-ins share one placeholder id — count each sale on its own.
  const uniqueCustomers = new Set(
    todaySalesList.map((s) =>
      s.customerId === "walk-in" || s.customerId === "guest" || s.customerId.startsWith("walk-")
        ? s.id
        : s.customerId,
    ),
  ).size;
  const now = useNow();
  const trend = now ? weeklyTrend(sales, now) : [];
  const monthAgo = now ? new Date(now.getTime() - 30 * 86400000).toISOString() : "";
  const topSvc = topServices(sales.filter((s) => s.createdAt >= monthAgo));
  const barbers = staffList.filter(
    (s) => isActingBarber(s) && s.branchId === branchId && s.active,
  );
  const maxServiceCount = topSvc[0]?.count ?? 1;

  return (
    <>
      <Topbar
        title="Dashboard"
        actions={
          <span className="hidden text-xs text-[var(--text-faint)] sm:block">
            {branch?.name ?? "Owner Portal"}
          </span>
        }
      />
      <PageTransition>
        <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                {greeting(now)}, {session.name.split(" ")[0]}
              </p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                Here&apos;s your {branch?.name ?? "barbershop"} overview for today.
              </p>
            </div>
            <QuickActions className="lg:w-[30rem] lg:shrink-0" />
          </div>

          <HeroStatCard
            label="Today's sales"
            value={formatCurrency(todaySales)}
            pill={`${todaySalesList.length} transaction${todaySalesList.length === 1 ? "" : "s"}`}
            bars={trend.map((t, i) => ({
              label: i === trend.length - 1 ? "Today" : t.day,
              value: t.sales,
            }))}
          />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              icon={Users}
              chip="mint"
              value={String(uniqueCustomers)}
              label={`Customers · ${CUSTOMERS.length} in CRM`}
              delay={0}
            />
            <StatTile
              icon={ListOrdered}
              chip="amber"
              value={String(waiting)}
              label={`Queue · ${queue.filter((q) => q.status === "in-service").length} in service`}
              delay={0.05}
            />
            <StatTile
              icon={CalendarDays}
              chip="sky"
              value={String(todayBookings)}
              label={`Bookings · ${todayConfirmedBookings} confirmed`}
              delay={0.1}
            />
            <StatTile
              icon={Clock}
              chip="coral"
              value={String(Math.round(avgWait))}
              unit="min"
              label={waiting > 0 ? "Avg wait · live estimate" : "Avg wait · queue clear"}
              delay={0.15}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <SalesChart data={trend} title="Last 7 Days" />
            </div>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-[var(--gold)]" />
                  Top Services
                </CardTitle>
              </CardHeader>
              <div className="space-y-4">
                {topSvc.length === 0 && (
                  <p className="text-sm text-[var(--text-muted)]">No service sales yet.</p>
                )}
                {topSvc.map((svc, i) => (
                  <motion.div
                    key={svc.name}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 + i * 0.05 }}
                  >
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <span className="font-medium">{svc.name}</span>
                      <span className="text-[var(--text-muted)]">{svc.count}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                      <motion.div
                        className="h-full rounded-full gold-gradient"
                        initial={{ width: 0 }}
                        animate={{ width: `${(svc.count / maxServiceCount) * 100}%` }}
                        transition={{ delay: 0.2 + i * 0.05, duration: 0.6 }}
                      />
                    </div>
                  </motion.div>
                ))}
              </div>
              <p className="mt-4 text-xs text-[var(--text-faint)]">
                Based on the last 30 days · {branch?.name ?? ""}
              </p>
            </Card>
          </div>

          <div>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">Live Staff Panel</h2>
              <div className="flex items-center gap-2">
                <Badge variant="success">
                  {barbers.filter((b) => staffStatuses[b.id] === "available").length} available
                </Badge>
                <Badge variant="warning">
                  {barbers.filter((b) => staffStatuses[b.id] === "busy").length} busy
                </Badge>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {barbers.map((staff, i) => {
                const status = staffStatuses[staff.id];
                const currentCustomer = queue.find(
                  (q) =>
                    q.assignedStaffId === staff.id && q.status === "in-service",
                )?.customerName;
                return (
                  <motion.div
                    key={staff.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25 + i * 0.05 }}
                  >
                    <StaffCard
                      staff={staff}
                      status={status}
                      currentCustomer={currentCustomer}
                    />
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </PageTransition>
    </>
  );
}
