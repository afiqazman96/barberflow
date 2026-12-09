"use client";

import { Users, CalendarDays, Wallet, Sparkles, Armchair, Scissors } from "lucide-react";
import { Topbar } from "@/components/layout/app-shell";
import { PageTransition } from "@/components/layout/page-transition";
import { FeatureStatCard } from "@/components/domain/feature-stat-card";
import { SalesChart, PopularServicesBars } from "@/components/domain/charts";
import { CustomerStatsDonut } from "@/components/domain/customer-stats-donut";
import {
  TodaysQueueCard,
  TodaysScheduleCard,
  BarberAvailabilityCard,
  RecentTransactionsCard,
} from "@/components/domain/dashboard-widgets";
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

/** A small decorative barber-pole mark — the flourish on the "most popular
 * service" card. Drawn, not sourced, like every other icon in this UI. */
function BarberPoleArt() {
  return (
    <svg width="48" height="48" viewBox="0 0 72 72" aria-hidden>
      <defs>
        <clipPath id="pole-clip">
          <rect x="24" y="4" width="24" height="64" rx="12" />
        </clipPath>
      </defs>
      <g clipPath="url(#pole-clip)">
        <rect x="24" y="4" width="24" height="64" fill="#f7f1e7" />
        {Array.from({ length: 6 }).map((_, i) => (
          <rect key={i} x={-10 + i * 16} y="4" width="8" height="76" fill="var(--coral)" transform="skewX(-20)" />
        ))}
      </g>
      <rect x="24" y="2" width="24" height="7" rx="3.5" fill="#2a2a2a" />
      <rect x="24" y="63" width="24" height="7" rx="3.5" fill="#2a2a2a" />
    </svg>
  );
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
  const yesterdayBookings = bookings.filter((b) => b.date === yesterdayIso).length;

  // Customer mix — derived from fields the CRM already tracks (visits,
  // membership), not a new segmentation concept. Buckets are mutually
  // exclusive: a paid tier wins over "new" even on someone's first visit.
  const memberCustomers = CUSTOMERS.filter((c) => c.membership !== "none").length;
  const newCustomers = CUSTOMERS.filter((c) => c.membership === "none" && c.visits <= 1).length;
  const existingCustomers = CUSTOMERS.length - newCustomers - memberCustomers;
  const topService = topSvc[0];

  return (
    <>
      <Topbar title="Dashboard" />
      <PageTransition>
        <div className="dashboard-glass relative -m-4 overflow-hidden bg-gradient-to-b from-[#1c1611] via-[var(--hero-bg)] to-[#0a0806] p-4 md:-m-6 md:p-6">
          {/* Anchored to the viewport, not the (taller, scrolling) page — the
              reference's warm wave glow sits right behind the floating dock
              regardless of how far the content below it scrolls. */}
          <div className="pointer-events-none fixed inset-x-0 bottom-0 z-0 h-56">
            <div className="absolute -bottom-16 -left-16 h-56 w-72 rounded-full bg-[var(--coral)]/45 blur-3xl" />
            <div className="absolute -bottom-16 -right-16 h-56 w-72 rounded-full bg-[var(--gold)]/40 blur-3xl" />
            <svg
              className="absolute inset-x-0 bottom-0 h-full w-full"
              viewBox="0 0 1600 300"
              preserveAspectRatio="none"
              aria-hidden
            >
              <path
                d="M0,160 C300,100 500,220 800,170 C1100,120 1300,200 1600,150 L1600,300 L0,300 Z"
                fill="#0d0a08"
                opacity="0.6"
              />
            </svg>
          </div>

          {/* A drawn stand-in for the reference's barbershop-mirror photo —
              no real photography to source, so a softly lit corner scene
              instead. Desktop only, tucked behind the greeting row. */}
          <div className="pointer-events-none absolute right-0 top-0 hidden h-64 w-[26rem] overflow-hidden rounded-bl-[3rem] opacity-60 lg:block">
            <div className="absolute inset-0 bg-gradient-to-bl from-white/10 via-transparent to-transparent" />
            <div className="absolute right-10 top-8 h-36 w-28 rounded-2xl border-2 border-[var(--gold-soft)]/40 shadow-[0_0_40px_rgba(201,162,39,0.25)]" />
            <Scissors className="absolute right-16 top-6 h-8 w-8 -rotate-12 text-[var(--gold-soft)]/70" strokeWidth={1.25} />
            <Armchair className="absolute bottom-0 right-6 h-28 w-28 text-white/15" strokeWidth={1} />
          </div>

          <div className="relative mx-auto max-w-7xl space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-display text-xl font-bold tracking-tight text-[var(--hero-text)] sm:text-2xl">
                  {greeting(now)},{" "}
                  <span className="text-[var(--coral)]">{session.name.split(" ")[0]}</span>{" "}
                  <span aria-hidden>👋</span>
                </p>
                <p className="mt-1 text-sm text-[var(--hero-text-muted)]">
                  Here&apos;s your {branch?.name ?? "barbershop"} overview for today.
                </p>
              </div>
              {now && (
                <span className="shrink-0 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-[var(--hero-text)] shadow-[var(--shadow-soft)]">
                  {now.toLocaleDateString("en-GB", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <FeatureStatCard
                icon={CalendarDays}
                tone="charcoal"
                value={String(todayBookings)}
                label={`Today's Bookings · ${todayConfirmedBookings} confirmed`}
                delay={0}
                trend={dayOverDay(todayBookings, yesterdayBookings)}
              />
              <FeatureStatCard
                icon={Users}
                tone="ivory"
                value={String(CUSTOMERS.length)}
                label="Customers"
                delay={0.05}
              />
              <FeatureStatCard
                icon={Wallet}
                tone="coral"
                value={formatCurrency(todaySales)}
                label={`Today's Sales · ${todaySalesList.length} txn${todaySalesList.length === 1 ? "" : "s"}`}
                delay={0.1}
                trend={dayOverDay(todaySales, yesterdaySales)}
              />
              <FeatureStatCard
                icon={Sparkles}
                tone="silver"
                value={topService?.name ?? "—"}
                label={`Most Popular · ${topService?.count ?? 0} bookings`}
                artwork={<BarberPoleArt />}
                delay={0.15}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
            <TodaysScheduleCard bookings={todaysBookings} />
            <SalesChart
              data={trend}
              title="Revenue Performance"
              periodLabel="Last 7 days"
              tint="coral"
              readout={{
                value: formatCurrency(todaySales),
                trend: dayOverDay(todaySales, yesterdaySales),
              }}
            />
            <div className="flex flex-col gap-6">
              <CustomerStatsDonut
                total={CUSTOMERS.length}
                segments={[
                  { label: "New Customers", count: newCustomers },
                  { label: "Existing Customers", count: existingCustomers },
                  { label: "Members", count: memberCustomers },
                ]}
              />
              <PopularServicesBars
                data={topSvc}
                footnote={`Based on the last 30 days · ${branch?.name ?? ""}`}
              />
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <TodaysQueueCard
              tickets={queue}
              avgWaitLabel={
                waiting > 0 ? `~${Math.round(avgWait)} min avg wait` : "Queue clear"
              }
            />
            <BarberAvailabilityCard
              barbers={barbers}
              statuses={staffStatuses}
              currentCustomerFor={(staffId) =>
                queue.find((q) => q.assignedStaffId === staffId && q.status === "in-service")
                  ?.customerName
              }
              viewAllHref="/owner/staff"
            />
            <RecentTransactionsCard sales={todaySalesList} viewAllHref="/owner/pos/receipts" />
            </div>
          </div>
        </div>
      </PageTransition>
    </>
  );
}
