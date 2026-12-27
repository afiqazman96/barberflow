"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Search, Phone, Mail, Calendar, Scissors, Users } from "lucide-react";
import { Topbar } from "@/components/layout/app-shell";
import { PageTransition } from "@/components/layout/page-transition";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useAppStore } from "@/lib/store/app-store";
import { MembershipValidity } from "@/components/domain/membership-picker";
import type { Customer } from "@/lib/types";
import { formatCurrency, formatDate, initials } from "@/lib/utils";

export default function CashierCustomerPage() {
  const CUSTOMERS = useAppStore((s) => s.customers);
  const STAFF = useAppStore((s) => s.staff);
  const [search, setSearch] = useState("");
  const [membershipFilter, setMembershipFilter] = useState<string>("all");
  const [selected, setSelected] = useState<Customer | null>(null);

  // The header search's `?q=` seeds this page's own name/phone filter.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setSearch(q);
  }, []);

  const filtered = useMemo(() => {
    return CUSTOMERS.filter((c) => {
      const matchSearch =
        !search ||
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.phone.includes(search) ||
        c.email?.toLowerCase().includes(search.toLowerCase());
      const matchMembership =
        membershipFilter === "all" || c.membership === membershipFilter;
      return matchSearch && matchMembership;
    });
  }, [CUSTOMERS, search, membershipFilter]);

  return (
    <>
      <Topbar
        title="Customers"
        actions={
          <span className="text-xs text-[var(--text-faint)]">
            {CUSTOMERS.length} total
          </span>
        }
      />
      <PageTransition>
        <div className="mx-auto max-w-7xl space-y-5 p-4 md:p-6">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
              <Input
                className="pl-10"
                placeholder="Search name, phone, or email…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select
              aria-label="Filter by membership"
              value={membershipFilter}
              onChange={(e) => setMembershipFilter(e.target.value)}
              className="sm:w-auto"
            >
              <option value="all">All Memberships</option>
              <option value="none">Walk-in</option>
              <option value="silver">Silver</option>
              <option value="gold">Gold</option>
              <option value="platinum">Platinum</option>
            </Select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] shadow-[var(--shadow-soft)]">
            <div className="hidden grid-cols-[1fr_auto_auto_auto] gap-4 border-b border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-3 text-xs font-medium uppercase tracking-wider text-[var(--text-faint)] md:grid">
              <span>Customer</span>
              <span className="w-24 text-center">Membership</span>
              <span className="w-16 text-center">Visits</span>
              <span className="w-28 text-right">Total Spend</span>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {filtered.map((customer, i) => (
                <motion.button
                  key={customer.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: Math.min(i * 0.02, 0.5) }}
                  onClick={() => setSelected(customer)}
                  className="flex w-full items-center gap-4 px-4 py-3 text-left transition hover:bg-[var(--bg-muted)]"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--gold)]/15 font-display text-xs font-semibold text-[var(--gold-soft)]">
                      {initials(customer.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{customer.name}</p>
                      <p className="truncate text-xs text-[var(--text-faint)]">
                        {customer.phone}
                      </p>
                    </div>
                  </div>
                  <div className="hidden w-24 justify-center md:flex">
                    <StatusBadge status={customer.membership} />
                  </div>
                  <span className="hidden w-16 text-center text-sm md:block">
                    {customer.visits}
                  </span>
                  <span className="hidden w-28 text-right text-sm font-medium text-[var(--gold-soft)] md:block">
                    {formatCurrency(customer.totalSpent)}
                  </span>
                  <div className="flex flex-col items-end gap-1 md:hidden">
                    <StatusBadge status={customer.membership} />
                    <span className="text-xs text-[var(--text-faint)]">
                      {customer.visits} visits · {formatCurrency(customer.totalSpent)}
                    </span>
                  </div>
                </motion.button>
              ))}
            </div>
          </div>

          {filtered.length === 0 && (
            <Card className="py-4">
              <EmptyState
                icon={Users}
                title="No customers found"
                description="Try a different search or filter."
              />
            </Card>
          )}

          <p className="text-center text-xs text-[var(--text-faint)]">
            Showing {filtered.length} of {CUSTOMERS.length} customers
          </p>
        </div>
      </PageTransition>

      <Modal
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
        title={selected?.name}
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--gold)]/15 font-display text-lg font-bold text-[var(--gold-soft)]">
                {initials(selected.name)}
              </div>
              <div>
                <StatusBadge status={selected.membership} />
                <MembershipValidity customer={selected} />
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  Last visit{" "}
                  {selected.lastVisit ? formatDate(selected.lastVisit) : "—"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[var(--bg-muted)] p-3">
                <p className="text-xs text-[var(--text-faint)]">Visits</p>
                <p className="font-display text-xl font-semibold">
                  {selected.visits}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-muted)] p-3">
                <p className="text-xs text-[var(--text-faint)]">Total Spend</p>
                <p className="font-display text-xl font-semibold text-[var(--gold-soft)]">
                  {formatCurrency(selected.totalSpent)}
                </p>
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <p className="flex items-center gap-2 text-[var(--text-muted)]">
                <Phone className="h-4 w-4" />
                {selected.phone}
              </p>
              {selected.email && (
                <p className="flex items-center gap-2 text-[var(--text-muted)]">
                  <Mail className="h-4 w-4" />
                  {selected.email}
                </p>
              )}
              <p className="flex items-center gap-2 text-[var(--text-muted)]">
                <Calendar className="h-4 w-4" />
                Last visit{" "}
                {selected.lastVisit ? formatDate(selected.lastVisit) : "No visits yet"}
              </p>
              {selected.preferredStaffId && (
                <p className="flex items-center gap-2 text-[var(--text-muted)]">
                  <Scissors className="h-4 w-4" />
                  Preferred:{" "}
                  {STAFF.find((s) => s.id === selected.preferredStaffId)?.name ??
                    "—"}
                </p>
              )}
            </div>

            {selected.notes && (
              <div className="rounded-xl bg-[var(--bg-muted)] p-3 text-sm text-[var(--text-muted)]">
                {selected.notes}
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
