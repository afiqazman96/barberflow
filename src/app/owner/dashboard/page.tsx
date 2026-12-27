"use client";

import {
  Users,
  CalendarDays,
  Wallet,
  Scissors,
  Store,
  UserCog,
  CalendarPlus,
} from "lucide-react";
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
import { OnboardingChecklist } from "@/components/domain/onboarding-checklist";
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

/** A small decorative barber-pole, drawn (not sourced) — the "most popular
 * service" card's flourish, matching the reference's own pole icon. */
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
          <rect
            key={i}
            x={-10 + i * 16}
            y="4"
            width="8"
            height="76"
            fill="var(--gold)"
            transform="skewX(-20)"
          />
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
  const services = useAppStore((s) => s.services);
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
  const weekAgo = now ? new Date(now.getTime() - 7 * 86400000).toISOString() : "";
  const topSvc = topServices(sales.filter((s) => s.createdAt >= weekAgo));
  const topService = topSvc[0];
  const barbers = staffList.filter(
    (s) => isActingBarber(s) && s.branchId === branchId && s.active,
  );

  const onboardingSteps = [
    // Everything below hangs off a branch: no chairs, queue or till without one.
    {
      key: "branch",
      label: "Add your branch",
      description: "Address, opening hours & chairs",
      href: "/owner/settings?tab=branches",
      icon: Store,
      done: branches.length > 0,
    },
    {
      key: "services",
      label: "Add your services",
      description: "Haircuts, treatments & pricing",
      href: "/owner/settings?tab=services",
      icon: Scissors,
      done: services.length > 0,
    },
    {
      key: "staff",
      label: "Add your barbers",
      description: "Working alone? Put yourself on a chair",
      href: branches.length > 0 && barbers.length === 0 ? "/owner/settings?tab=chairs" : "/owner/staff",
      icon: UserCog,
      done: barbers.length > 0,
    },
    {
      key: "booking",
      label: "Get your first booking",
      description: "Or log a walk-in from the queue",
      href: "/owner/appointment?new=1",
      icon: CalendarPlus,
      done: bookings.length > 0 || sales.length > 0,
    },
  ];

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

  return (
    <>
      <Topbar title="Dashboard" />
      <PageTransition>
        <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                {greeting(now)}, <span className="text-[var(--gold-soft)]">{session.name.split(" ")[0]}</span>{" "}
                👋
              </p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                Here&apos;s your {branch?.name ?? "barbershop"} overview for today.
              </p>
            </div>
            {now && (
              <span className="inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2 text-sm font-medium text-[var(--text)] lg:self-auto">
                <CalendarDays className="h-4 w-4 text-[var(--gold-soft)]" />
                {new Intl.DateTimeFormat("en-MY", {
                  weekday: "long",
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                }).format(now)}
              </span>
            )}
          </div>

          <OnboardingChecklist steps={onboardingSteps} />

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <FeatureStatCard
              icon={CalendarDays}
              tone="coral"
              value={String(todayBookings)}
              label={`Today's Bookings · ${todayConfirmedBookings} confirmed`}
              trend={dayOverDay(todayBookings, yesterdayBookings)}
              delay={0}
            />
            <FeatureStatCard
              icon={Users}
              tone="tangerine"
              value={String(CUSTOMERS.length)}
              label="Customers"
              delay={0.05}
            />
            <FeatureStatCard
              icon={Wallet}
              tone="sunyellow"
              value={formatCurrency(todaySales)}
              label={`Today's Sales · ${todaySalesList.length} txn${todaySalesList.length === 1 ? "" : "s"}`}
              trend={dayOverDay(todaySales, yesterdaySales)}
              delay={0.1}
            />
            <FeatureStatCard
              icon={Scissors}
              tone="charcoal"
              value={topService?.name ?? "—"}
              label={`Most Popular · ${topService?.count ?? 0} bookings`}
              artwork={<BarberPoleArt />}
              delay={0.15}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <TodaysScheduleCard bookings={todaysBookings} viewAllHref="/owner/appointment" />
            <SalesChart
              data={trend}
              title="Revenue Performance"
              periodLabel="Last 7 days"
              readout={{ value: formatCurrency(todaySales), trend: dayOverDay(todaySales, yesterdaySales) }}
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
                title="Popular Services (This Week)"
                footnote={`This week · ${branch?.name ?? ""}`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <TodaysQueueCard
              tickets={queue}
              avgWaitLabel={waiting > 0 ? `~${Math.round(avgWait)} min avg wait` : "Queue clear"}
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
      </PageTransition>
    </>
  );
}
