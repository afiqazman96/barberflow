"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Wallet, TrendingUp, Info, Receipt, HandCoins, CalendarX } from "lucide-react";
import { Topbar } from "@/components/layout/app-shell";
import { PageTransition } from "@/components/layout/page-transition";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FeatureStatCard } from "@/components/domain/feature-stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { useAppStore } from "@/lib/store/app-store";
import { useStaffPortal } from "@/hooks/use-staff-portal";
import { formatCurrency, formatDateTime, todayIso } from "@/lib/utils";

type Ledger = { earned: number; paid: number; owed: number };

export default function StaffCommissionPage() {
  const { staff, staffSales } = useStaffPortal();

  const [ledger, setLedger] = useState<Ledger | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/commission/my-ledger", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Ledger | null) => {
        if (!cancelled && data) setLedger(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // staffSales is every sale ever attributed to this barber (History wants
  // that). This page is titled "Today's breakdown", so it needs its own
  // date-scoped, non-voided slice rather than reusing the raw list.
  const today = todayIso();
  const todaySales = staffSales.filter(
    (s) => !s.voided && s.createdAt.slice(0, 10) === today,
  );
  const todaySalesTotal = todaySales.reduce((sum, s) => sum + s.total, 0);
  const todayCommissionTotal = todaySales.reduce((sum, s) => sum + s.commission, 0);

  const commissionRules = useAppStore((s) => s.commissionRules);
  const activeRules = commissionRules.filter((r) => r.active);
  const hasOverride = activeRules.some((r) => r.staffId === staff.id);

  return (
    <>
      <Topbar title="Commission" />
      <PageTransition>
        <div className="mx-auto max-w-lg space-y-6 p-4 md:p-6">
      <motion.header
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gold-soft)]">
          Earnings
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight">
          Commission
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Your cut from services & retail
        </p>
      </motion.header>

      <div className="grid grid-cols-2 gap-3">
        <FeatureStatCard
          icon={Wallet}
          tone="coral"
          value={formatCurrency(staff.todayCommission)}
          label={`Today · live ${formatCurrency(todayCommissionTotal)}`}
          delay={0.05}
        />
        <FeatureStatCard
          icon={TrendingUp}
          tone="tangerine"
          value={formatCurrency(staff.monthlyCommission)}
          label={`This month · ${formatCurrency(staff.monthlySales)} sales`}
          delay={0.1}
        />
      </div>

      <Card className="border-[var(--gold)]/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HandCoins className="h-4 w-4 text-[var(--gold-soft)]" />
            Lifetime Payouts
          </CardTitle>
          <span className="text-sm text-[var(--text-muted)]">Every branch</span>
        </CardHeader>
        {ledger ? (
          <div className="grid grid-cols-3 gap-3 text-center">
            <div>
              <p className="font-display text-sm sm:text-lg font-semibold">
                {formatCurrency(ledger.earned)}
              </p>
              <p className="text-xs text-[var(--text-faint)]">Earned</p>
            </div>
            <div>
              <p className="font-display text-sm sm:text-lg font-semibold">
                {formatCurrency(ledger.paid)}
              </p>
              <p className="text-xs text-[var(--text-faint)]">Paid out</p>
            </div>
            <div>
              <p className="font-display text-sm sm:text-lg font-semibold text-[var(--gold-soft)]">
                {formatCurrency(ledger.owed)}
              </p>
              <p className="text-xs text-[var(--text-faint)]">Still owed</p>
            </div>
          </div>
        ) : (
          <p className="py-2 text-center text-sm text-[var(--text-muted)]">Loading…</p>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Today&apos;s breakdown</CardTitle>
          <span className="text-sm text-[var(--text-muted)]">
            {todaySales.length} transactions
          </span>
        </CardHeader>
        {todaySales.length === 0 ? (
          <EmptyState
            icon={CalendarX}
            title="No sales recorded yet today"
            description="Your completed sales will show up here as you go."
          />
        ) : (
          <div className="space-y-2">
            {todaySales.slice(0, 8).map((sale, i) => (
              <motion.div
                key={sale.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.04 * i }}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 px-3 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{sale.customerName}</p>
                  <p className="text-xs text-[var(--text-faint)]">
                    {sale.items.map((i) => i.name).join(" · ")}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-[10px] text-[var(--text-faint)]">
                    <Receipt className="h-3 w-3" />
                    {sale.receiptNo} · {formatDateTime(sale.createdAt)}
                  </p>
                </div>
                <div className="ml-3 shrink-0 text-right">
                  <p className="font-display font-semibold text-[var(--gold-soft)]">
                    +{formatCurrency(sale.commission)}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    on {formatCurrency(sale.total)}
                  </p>
                </div>
              </motion.div>
            ))}
            {todaySales.length > 8 && (
              <Link
                href="/staff/history"
                className="block pt-1 text-center text-xs text-[var(--gold-soft)] underline-offset-4 hover:underline"
              >
                +{todaySales.length - 8} more today · view in History
              </Link>
            )}
          </div>
        )}
        {todaySales.length > 0 && (
          <div className="mt-4 flex justify-between border-t border-[var(--border)] pt-4 text-sm">
            <span className="text-[var(--text-muted)]">Session total</span>
            <span className="font-display font-semibold">
              {formatCurrency(todayCommissionTotal)} / {formatCurrency(todaySalesTotal)}
            </span>
          </div>
        )}
      </Card>

      <Card className="border-[var(--gold)]/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="h-4 w-4 text-[var(--gold-soft)]" />
            Commission rules
          </CardTitle>
        </CardHeader>
        <div className="space-y-2">
          {activeRules.map((rule) => (
            <div
              key={rule.id}
              className="flex items-start justify-between gap-3 rounded-lg bg-[var(--bg-muted)]/60 px-3 py-2.5"
            >
              <div>
                <p className="text-sm font-medium">{rule.name}</p>
                <p className="text-xs text-[var(--text-faint)]">
                  {rule.appliesTo === "all"
                    ? "All items"
                    : rule.appliesTo.charAt(0).toUpperCase() + rule.appliesTo.slice(1)}
                  {rule.staffId && rule.staffId === staff.id && " · Your override"}
                </p>
              </div>
              <Badge variant="gold">
                {rule.type === "percentage"
                  ? `${rule.value}%`
                  : rule.type === "fixed"
                    ? formatCurrency(rule.value)
                    : `+${rule.value}%`}
              </Badge>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-[var(--text-faint)]">
          Commissions are calculated at checkout.{" "}
          {hasOverride
            ? "You have a personal override in effect — it's marked above. Other bonuses stack on top."
            : "You're on the standard rate for each rule above — ask your owner if you think you're due an override."}
        </p>
      </Card>
        </div>
      </PageTransition>
    </>
  );
}
