"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  TrendingUp,
  Users,
  Repeat,
  Award,
  Scissors,
  FileSpreadsheet,
  FileText,
  ShoppingCart,
  Package,
  Percent,
  ListOrdered,
  CalendarDays,
  Clock,
  UserCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Topbar } from "@/components/layout/app-shell";
import { PageTransition } from "@/components/layout/page-transition";
import { SalesChart, PeakHoursChart } from "@/components/domain/charts";
import { FeatureStatCard } from "@/components/domain/feature-stat-card";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DatePicker } from "@/components/ui/date-time";
import { Label, Select } from "@/components/ui/input";
import { useAppStore } from "@/lib/store/app-store";
import { isActingBarber } from "@/lib/auth/roles";
import { peakHours, topServices, weeklyTrend } from "@/lib/analytics";
import { useNow } from "@/hooks/use-now";
import { cn, formatCurrency, initials, todayIso } from "@/lib/utils";
import {
  buildBookingReport,
  buildCommissionReport,
  buildCustomerReport,
  buildProductReport,
  buildQueueReport,
  buildRosterReport,
  buildSalesReport,
  buildServiceReport,
  buildShiftReport,
  buildStaffReport,
} from "@/lib/reports/builders";
import {
  downloadExcel,
  downloadPdf,
  type BuiltReport,
} from "@/lib/reports/export";

const TABS = [
  { id: "overview", label: "Overview", icon: TrendingUp },
  { id: "sales", label: "POS Sales", icon: ShoppingCart },
  { id: "staff", label: "Staff", icon: Users },
  { id: "customers", label: "Customers", icon: UserCircle },
  { id: "services", label: "Services", icon: Scissors },
  { id: "products", label: "Products", icon: Package },
  { id: "commission", label: "Commission", icon: Percent },
  { id: "queue", label: "Queue", icon: ListOrdered },
  { id: "bookings", label: "Appointments", icon: CalendarDays },
  { id: "shifts", label: "Shifts", icon: Clock },
  { id: "roster", label: "Roster", icon: CalendarDays },
] as const;

type TabId = (typeof TABS)[number]["id"];

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const RANGES = [
  { id: "today", label: "Today", from: () => todayIso() },
  { id: "7d", label: "7 days", from: () => daysAgoIso(6) },
  { id: "30d", label: "30 days", from: () => daysAgoIso(29) },
  { id: "all", label: "All time", from: () => "" },
] as const;

/** Sentinel for "every branch", distinct from any real branch id. */
const ALL_BRANCHES = "all";

export default function OwnerReportsPage() {
  const [tab, setTab] = useState<TabId>("overview");
  const [exporting, setExporting] = useState<"excel" | "pdf" | null>(null);
  const [from, setFrom] = useState(() => daysAgoIso(29));
  const [to, setTo] = useState(() => todayIso());
  const [includeVoided, setIncludeVoided] = useState(false);

  // Same "only fade the edge when there's actually more to scroll to" guard
  // as PillTabs — an unconditional mask clips the first/last tab on any
  // viewport wide enough to fit all seven without scrolling.
  const tabsScrollerRef = useRef<HTMLDivElement>(null);
  const [tabsOverflowing, setTabsOverflowing] = useState(false);
  useEffect(() => {
    const el = tabsScrollerRef.current;
    if (!el) return;
    const check = () => setTabsOverflowing(el.scrollWidth > el.clientWidth + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const allSales = useAppStore((s) => s.sales);
  const allStaff = useAppStore((s) => s.staff);
  const CUSTOMERS = useAppStore((s) => s.customers);
  const services = useAppStore((s) => s.services);
  const products = useAppStore((s) => s.products);
  const allQueue = useAppStore((s) => s.queue);
  const allBookings = useAppStore((s) => s.bookings);
  const allShifts = useAppStore((s) => s.shifts);
  const roster = useAppStore((s) => s.roster);
  const leaves = useAppStore((s) => s.leaves);
  const branches = useAppStore((s) => s.branches);
  const branchId = useAppStore((s) => s.branchId);
  const business = useAppStore((s) => s.businessProfile);

  // This page's own scope — independent of the sidebar's "Viewing Branch"
  // switcher, which stays a single real branch for POS/drawer screens and
  // can't express "every branch". Follows the switcher until something else is
  // picked here, and again as soon as the switcher moves: on a fresh load the
  // real branch only arrives after this page has rendered.
  const [picked, setPicked] = useState<{ scope: string; switcher: string } | null>(null);
  const scopeBranchId = picked?.switcher === branchId ? picked.scope : branchId;
  const allBranchesSelected = scopeBranchId === ALL_BRANCHES;
  const branchName = allBranchesSelected
    ? undefined
    : branches.find((b) => b.id === scopeBranchId)?.name;

  const staff = useMemo(
    () =>
      allBranchesSelected
        ? allStaff
        : allStaff.filter((s) => s.branchId === scopeBranchId),
    [allStaff, scopeBranchId, allBranchesSelected],
  );
  const queue = useMemo(
    () =>
      allBranchesSelected
        ? allQueue
        : allQueue.filter((q) => q.branchId === scopeBranchId),
    [allQueue, scopeBranchId, allBranchesSelected],
  );
  const bookings = useMemo(
    () =>
      allBranchesSelected
        ? allBookings
        : allBookings.filter((b) => b.branchId === scopeBranchId),
    [allBookings, scopeBranchId, allBranchesSelected],
  );
  const branchSales = useMemo(
    () =>
      allBranchesSelected
        ? allSales
        : allSales.filter((s) => s.branchId === scopeBranchId),
    [allSales, scopeBranchId, allBranchesSelected],
  );
  // A shift's own branch is where someone physically worked that day —
  // scoping by it (not home branch) correctly includes a covering day when
  // viewing the branch they covered.
  const shifts = useMemo(
    () =>
      allBranchesSelected
        ? allShifts
        : allShifts.filter((sh) => sh.branchId === scopeBranchId),
    [allShifts, scopeBranchId, allBranchesSelected],
  );
  // The roster is a home-branch assignment, not an event with its own
  // branch — scope it by home branch so a cover shift elsewhere doesn't
  // move someone's recurring schedule off this list.
  const staffForRoster = useMemo(
    () =>
      allBranchesSelected
        ? allStaff
        : allStaff.filter((s) => s.homeBranchId === scopeBranchId),
    [allStaff, scopeBranchId, allBranchesSelected],
  );
  const now = useNow();

  const inRange = (iso: string) => {
    const day = iso.slice(0, 10);
    if (from && day < from) return false;
    if (to && day > to) return false;
    return true;
  };

  const sales = useMemo(
    () =>
      branchSales.filter(
        (s) =>
          (includeVoided || !s.voided) && inRange(s.createdAt),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [branchSales, from, to, includeVoided],
  );

  const rangedQueue = useMemo(
    () => queue.filter((q) => inRange(q.createdAt)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queue, from, to],
  );
  const rangedBookings = useMemo(
    () => bookings.filter((b) => inRange(b.date)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bookings, from, to],
  );
  const rangedShifts = useMemo(
    () => shifts.filter((sh) => inRange(sh.date)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shifts, from, to],
  );

  const reports = useMemo(() => {
    const map: Record<Exclude<TabId, "overview">, BuiltReport> = {
      sales: buildSalesReport(sales, branchName),
      staff: buildStaffReport(staff, sales),
      customers: buildCustomerReport(CUSTOMERS),
      services: buildServiceReport(services, sales),
      products: buildProductReport(
        products,
        sales,
        allBranchesSelected ? branches.map((b) => b.id) : [scopeBranchId],
      ),
      commission: buildCommissionReport(sales),
      queue: buildQueueReport(rangedQueue),
      bookings: buildBookingReport(rangedBookings),
      shifts: buildShiftReport(rangedShifts, allStaff, branches),
      roster: buildRosterReport(staffForRoster, roster, leaves),
    };
    return map;
  }, [
    sales,
    staff,
    CUSTOMERS,
    services,
    products,
    rangedQueue,
    rangedBookings,
    rangedShifts,
    allStaff,
    branches,
    staffForRoster,
    roster,
    leaves,
    branchName,
    allBranchesSelected,
    scopeBranchId,
  ]);

  const activeReport = tab === "overview" ? null : reports[tab];

  const totalRevenue = sales.reduce((sum, s) => sum + s.total, 0);
  const avgTicket = totalRevenue / Math.max(sales.length, 1);

  const topStaff = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    sales.forEach((s) => {
      const cur = map.get(s.staffId) ?? { total: 0, count: 0 };
      map.set(s.staffId, { total: cur.total + s.total, count: cur.count + 1 });
    });
    return staff
      .filter((s) => isActingBarber(s))
      .map((member) => ({
        staff: member,
        ...(map.get(member.id) ?? { total: 0, count: 0 }),
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [sales, staff]);

  const returningRate = useMemo(() => {
    const repeat = CUSTOMERS.filter((c) => c.visits >= 3).length;
    return Math.round((repeat / Math.max(CUSTOMERS.length, 1)) * 100);
  }, [CUSTOMERS]);

  const retentionStats = {
    returning: returningRate,
    newThisMonth: CUSTOMERS.filter((c) => c.visits <= 2).length,
    avgVisits: (
      CUSTOMERS.reduce((s, c) => s + c.visits, 0) / Math.max(CUSTOMERS.length, 1)
    ).toFixed(1),
  };

  const topSvc = topServices(sales);
  const maxServiceCount = topSvc[0]?.count ?? 1;

  async function handleExport(format: "excel" | "pdf") {
    if (!activeReport) return;
    setExporting(format);
    try {
      if (format === "excel") {
        downloadExcel(activeReport);
      } else {
        downloadPdf(activeReport, {
          businessName: business.name,
          generatedAt: new Date().toLocaleString("en-MY"),
        });
      }
      toast.success(format === "excel" ? "Excel downloaded" : "PDF downloaded", {
        description: activeReport.title,
      });
    } catch (err) {
      toast.error("Export failed", {
        description: err instanceof Error ? err.message : "Try again",
      });
    } finally {
      setExporting(null);
    }
  }

  return (
    <>
      <Topbar title="Reports & Analytics" />
      <PageTransition>
        <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6">
          <div
            ref={tabsScrollerRef}
            className={cn(
              "flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
              tabsOverflowing &&
                "[mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]",
            )}
          >
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-[var(--gold)] text-[var(--on-gold)] ring-1 ring-inset ring-[var(--border)]"
                      : "bg-[var(--bg-elevated)] text-[var(--text-muted)] ring-1 ring-inset ring-[var(--border)] hover:text-[var(--text)]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <Card className="p-4">
            <div className="flex flex-wrap items-end gap-3">
              {branches.length > 1 && (
                <div>
                  <Label>Branch</Label>
                  <Select
                    value={scopeBranchId}
                    onChange={(e) => setPicked({ scope: e.target.value, switcher: branchId })}
                    className="w-44"
                  >
                    <option value={ALL_BRANCHES}>All Branches</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
              <div>
                <Label htmlFor="rp-from">From</Label>
                <DatePicker
                  id="rp-from"
                  value={from}
                  max={to || undefined}
                  onChange={setFrom}
                  className="w-40"
                />
              </div>
              <div>
                <Label htmlFor="rp-to">To</Label>
                <DatePicker
                  id="rp-to"
                  value={to}
                  min={from || undefined}
                  onChange={setTo}
                  className="w-40"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {RANGES.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setFrom(r.from());
                      setTo(todayIso());
                    }}
                    className="rounded-full border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--text-muted)] transition hover:border-[var(--gold-dim)] hover:text-[var(--text)]"
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <input
                  type="checkbox"
                  checked={includeVoided}
                  onChange={(e) => setIncludeVoided(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--gold)]"
                />
                Include voided
              </label>
              <span className="ml-auto text-xs text-[var(--text-faint)]">
                {sales.length} of {branchSales.length} sales
              </span>
            </div>
          </Card>

          {tab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <FeatureStatCard
                  icon={TrendingUp}
                  tone="coral"
                  value={formatCurrency(totalRevenue)}
                  label={`Revenue · ${sales.length} txn${sales.length === 1 ? "" : "s"}`}
                  delay={0}
                />
                <FeatureStatCard
                  icon={Award}
                  tone="tangerine"
                  value={formatCurrency(avgTicket)}
                  label="Avg ticket"
                  delay={0.05}
                />
                <FeatureStatCard
                  icon={Repeat}
                  tone="sunyellow"
                  value={`${retentionStats.returning}%`}
                  label={`Returning · ${retentionStats.newThisMonth} new`}
                  delay={0.1}
                />
                <FeatureStatCard
                  icon={Users}
                  tone="charcoal"
                  value={retentionStats.avgVisits}
                  label="Avg visits / customer"
                  delay={0.15}
                />
              </div>

              <Card className="p-4">
                <p className="text-sm text-[var(--text-muted)]">
                  Pick a tab above for a detailed table —{" "}
                  <strong className="text-[var(--text)]">POS Sales</strong>,{" "}
                  <strong className="text-[var(--text)]">Staff</strong>,{" "}
                  <strong className="text-[var(--text)]">Customers</strong>, plus
                  Services, Products, Commission, Queue, and Appointments. Every
                  report honours the date range and exports to Excel or PDF.
                </p>
              </Card>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <SalesChart data={now ? weeklyTrend(branchSales, now) : []} title="Last 7 Days" />
                <PeakHoursChart data={peakHours(sales)} />
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Award className="h-4 w-4 text-[var(--gold-soft)]" />
                      Top Staff
                    </CardTitle>
                  </CardHeader>
                  <div className="space-y-3">
                    {topStaff.map((entry, i) => (
                      <motion.div
                        key={entry.staff.id}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="flex items-center gap-3 rounded-2xl bg-[var(--bg-muted)]/50 p-3"
                      >
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--gold)]/15 text-xs font-bold text-[var(--gold-soft)]">
                          {i + 1}
                        </span>
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--gold)]/10 font-display text-[10px] font-semibold text-[var(--gold-soft)]">
                          {initials(entry.staff.name)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {entry.staff.name}
                          </p>
                          <p className="text-xs text-[var(--text-faint)]">
                            {entry.count} sales
                          </p>
                        </div>
                        <p className="font-semibold text-[var(--gold-soft)]">
                          {formatCurrency(entry.total)}
                        </p>
                      </motion.div>
                    ))}
                  </div>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Scissors className="h-4 w-4 text-[var(--gold-soft)]" />
                      Top Services
                    </CardTitle>
                  </CardHeader>
                  <div className="space-y-4">
                    {topSvc.length === 0 && (
                      <p className="text-sm text-[var(--text-muted)]">No service sales in this range.</p>
                    )}
                    {topSvc.map((svc, i) => (
                      <div key={svc.name}>
                        <div className="mb-1 flex justify-between text-sm">
                          <span>{svc.name}</span>
                          <span className="text-[var(--text-muted)]">
                            {svc.count}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                          <motion.div
                            className="h-full rounded-full gold-gradient"
                            initial={{ width: 0 }}
                            animate={{
                              width: `${(svc.count / maxServiceCount) * 100}%`,
                            }}
                            transition={{ delay: 0.2 + i * 0.05 }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Repeat className="h-4 w-4 text-[var(--gold-soft)]" />
                      Retention
                    </CardTitle>
                  </CardHeader>
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-[var(--gold)]/20 bg-[var(--gold)]/5 p-4 text-center">
                      <p className="font-display text-4xl font-bold text-[var(--gold-soft)]">
                        {retentionStats.returning}%
                      </p>
                      <p className="mt-1 text-sm text-[var(--text-muted)]">
                        Returning customer rate
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-[var(--bg-muted)] p-3">
                        <p className="text-xs text-[var(--text-faint)]">
                          New (≤2 visits)
                        </p>
                        <p className="font-display text-xl font-semibold">
                          {retentionStats.newThisMonth}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[var(--bg-muted)] p-3">
                        <p className="text-xs text-[var(--text-faint)]">Members</p>
                        <p className="font-display text-xl font-semibold">
                          {
                            CUSTOMERS.filter((c) => c.membership !== "none")
                              .length
                          }
                        </p>
                      </div>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          )}

          {activeReport && (
            <ReportPanel
              report={activeReport}
              exporting={exporting}
              onExcel={() => void handleExport("excel")}
              onPdf={() => void handleExport("pdf")}
            />
          )}
        </div>
      </PageTransition>
    </>
  );
}

function ReportPanel({
  report,
  exporting,
  onExcel,
  onPdf,
}: {
  report: BuiltReport;
  exporting: "excel" | "pdf" | null;
  onExcel: () => void;
  onPdf: () => void;
}) {
  return (
    <div className="space-y-4">
      <Card className="p-4 md:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold">{report.title}</h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {report.description}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge variant="default">{report.rows.length} rows</Badge>
              {report.summary?.slice(0, 3).map((item) => (
                <Badge key={item.label} variant="gold">
                  {item.label}: {item.value}
                </Badge>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={onExcel}
              disabled={exporting !== null || report.rows.length === 0}
            >
              <FileSpreadsheet className="h-4 w-4" />
              {exporting === "excel" ? "Preparing…" : "Download Excel"}
            </Button>
            <Button
              onClick={onPdf}
              disabled={exporting !== null || report.rows.length === 0}
            >
              <FileText className="h-4 w-4" />
              {exporting === "pdf" ? "Preparing…" : "Download PDF"}
            </Button>
          </div>
        </div>
      </Card>

      {report.summary && report.summary.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {report.summary.map((item) => (
            <Card key={item.label} className="p-4">
              <p className="text-xs uppercase tracking-wide text-[var(--text-faint)]">
                {item.label}
              </p>
              <p className="mt-1 font-display text-lg font-semibold">
                {item.value}
              </p>
            </Card>
          ))}
        </div>
      )}

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-[var(--bg-muted)] text-xs uppercase tracking-wide text-[var(--text-faint)]">
              <tr>
                {report.columns.map((col) => (
                  <th
                    key={col.key}
                    className={`whitespace-nowrap px-4 py-3 font-medium ${
                      col.align === "right" ? "text-right" : ""
                    }`}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.rows.length === 0 && (
                <tr>
                  <td
                    colSpan={report.columns.length}
                    className="px-4 py-10 text-center text-[var(--text-muted)]"
                  >
                    No data in this date range.
                  </td>
                </tr>
              )}
              {report.rows.map((row, idx) => (
                <tr
                  key={idx}
                  className="border-t border-[var(--border)] hover:bg-[var(--bg-muted)]/40"
                >
                  {report.columns.map((col) => (
                    <td
                      key={col.key}
                      className={`whitespace-nowrap px-4 py-2.5 ${
                        col.align === "right" ? "text-right tabular-nums" : ""
                      }`}
                    >
                      {row[col.key] ?? ""}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
