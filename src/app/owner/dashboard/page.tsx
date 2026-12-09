"use client";

import {
  Users,
  ListOrdered,
  CalendarDays,
  Clock,
  Wallet,
} from "lucide-react";
import { Topbar } from "@/components/layout/app-shell";
import { PageTransition } from "@/components/layout/page-transition";
import { WelcomeBanner } from "@/components/domain/welcome-banner";
import { FeatureStatCard } from "@/components/domain/feature-stat-card";
import { StatTile } from "@/components/domain/stat-tile";
import { QuickActions } from "@/components/domain/quick-actions";
import { SalesChart, TopServicesDonut } from "@/components/domain/charts";
import {
  TodaysQueueCard,
  TodaysScheduleCard,
  BarberAvailabilityCard,
  RecentTransactionsCard,
} from "@/components/domain/dashboard-widgets";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { useSession } from "@/components/auth/session-provider";
import { useAppStore } from "@/lib/store/app-store";
import { isActingBarber } from "@/lib/auth/roles";
import { topServices, weeklyTrend } from "@/lib/analytics";
import { localIso } from "@/lib/roster";
import { useNow } from "@/hooks/use-now";
import { formatCurrency, todayIso } from "@/lib/utils";

function greeting(now: Date | null) {
  const hour = now?.getHours() ?? 12;
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** Day-over-day change — omitted (not just zeroed) when yesterday gives no
 * sane baseline to compare against, so the chip never implies a figure we
 * don't actually have. */
function dayOverDay(curr: number, prev: number): { value: string; direction: "up" | "down" } | undefined {
  if (prev <= 0) return curr > 0 ? { value: "+100%", direction: "up" } : undefined;
  const change = ((curr - prev) / prev) * 100;
  if (Math.abs(change) < 1) return undefined;
  return {
    value: `${change > 0 ? "+" : ""}${Math.round(change)}%`,
    direction: change > 0 ? "up" : "down",
  };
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
  const todaysBookings = bookings.filter((b) => b.date === today);
  const todayBookings = todaysBookings.length;
  const todayConfirmedBookings = todaysBookings.filter((b) => b.status === "confirmed").length;
  const avgWait =
    queue.filter((q) => q.status === "waiting").reduce((sum, q) => sum + q.estimatedWaitMins, 0) /
      Math.max(waiting, 1);
  // Anonymous walk-ins share one placeholder id — count each sale on its own.
  const uniqueCustomersOf = (list: typeof todaySalesList) =>
    new Set(
      list.map((s) =>
        s.customerId === "walk-in" || s.customerId === "guest" || s.customerId.startsWith("walk-")
          ? s.id
          : s.customerId,
      ),
    ).size;
  const uniqueCustomers = uniqueCustomersOf(todaySalesList);
  const now = useNow();
  const trend = now ? weeklyTrend(sales, now) : [];
  const monthAgo = now ? new Date(now.getTime() - 30 * 86400000).toISOString() : "";
  const topSvc = topServices(sales.filter((s) => s.createdAt >= monthAgo));
  const barbers = staffList.filter(
    (s) => isActingBarber(s) && s.branchId === branchId && s.active,
  );

  // Yesterday, for the KPI trend chips — trend[] already covers the last 7
  // days ending today, so the entry right before "today" is free.
  const yesterdayIso = now
    ? localIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
    : "";
  const yesterdaySales = trend.length >= 2 ? trend[trend.length - 2].sales : 0;
  const yesterdaySalesList = sales.filter(
    (s) => !s.voided && s.createdAt.slice(0, 10) === yesterdayIso,
  );
  const yesterdayBookings = bookings.filter((b) => b.date === yesterdayIso).length;

  return (
    <>
      <Topbar title="Dashboard" />
      <PageTransition>
        <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
            <WelcomeBanner
              greeting={greeting(now)}
              name={session.name.split(" ")[0]}
              subtitle={`Here's your ${branch?.name ?? "barbershop"} overview for today.`}
              dateLabel={now?.toLocaleDateString("en-GB", {
                weekday: "short",
                day: "numeric",
                month: "short",
              })}
            />
            <QuickActions className="sm:grid-cols-4 lg:w-72 lg:grid-cols-2" />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <FeatureStatCard
              icon={Wallet}
              tone="charcoal"
              value={formatCurrency(todaySales)}
              label={`Sales · ${todaySalesList.length} txn${todaySalesList.length === 1 ? "" : "s"}`}
              delay={0}
              trend={dayOverDay(todaySales, yesterdaySales)}
            />
            <FeatureStatCard
              icon={CalendarDays}
              tone="ivory"
              value={String(todayBookings)}
              label={`Appointments · ${todayConfirmedBookings} confirmed`}
              delay={0.05}
              trend={dayOverDay(todayBookings, yesterdayBookings)}
            />
            <FeatureStatCard
              icon={ListOrdered}
              tone="coral"
              value={String(waiting)}
              label={`Queue · ${queue.filter((q) => q.status === "in-service").length} in service`}
              delay={0.1}
            />
            <FeatureStatCard
              icon={Users}
              tone="gold"
              value={String(uniqueCustomers)}
              label={`Customers · ${CUSTOMERS.length} in CRM`}
              delay={0.15}
              trend={dayOverDay(uniqueCustomers, uniqueCustomersOf(yesterdaySalesList))}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              icon={Clock}
              chip="coral"
              value={String(Math.round(avgWait))}
              unit="min"
              label={waiting > 0 ? "Avg wait · live estimate" : "Avg wait · queue clear"}
              delay={0.2}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <TodaysQueueCard tickets={queue} />
            <TodaysScheduleCard bookings={todaysBookings} />
            <BarberAvailabilityCard
              barbers={barbers}
              statuses={staffStatuses}
              currentCustomerFor={(staffId) =>
                queue.find((q) => q.assignedStaffId === staffId && q.status === "in-service")
                  ?.customerName
              }
              viewAllHref="/owner/staff"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-1">
              <SalesChart
                data={trend}
                title="Sales Performance"
                readout={{
                  value: formatCurrency(todaySales),
                  trend: dayOverDay(todaySales, yesterdaySales),
                }}
              />
            </div>
            <Card>
              <CardHeader>
                <CardTitle>Top Services</CardTitle>
              </CardHeader>
              {topSvc.length === 0 ? (
                <p className="py-6 text-center text-sm text-[var(--text-muted)]">
                  No service sales yet.
                </p>
              ) : (
                <TopServicesDonut data={topSvc} />
              )}
              <p className="mt-4 text-xs text-[var(--text-faint)]">
                Based on the last 30 days · {branch?.name ?? ""}
              </p>
            </Card>
            <RecentTransactionsCard sales={todaySalesList} viewAllHref="/owner/pos/receipts" />
          </div>
        </div>
      </PageTransition>
    </>
  );
}
