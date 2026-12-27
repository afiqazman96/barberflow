"use client";

import { useConfirm } from "@/hooks/use-confirm";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Search,
  Phone,
  Mail,
  Calendar,
  Scissors,
  Download,
  GitMerge,
  Ticket,
  Trash2,
  UserPlus,
  Pencil,
  StickyNote,
  Users,
  Star,
  Crown,
  DollarSign,
} from "lucide-react";
import { Topbar } from "@/components/layout/app-shell";
import { PageTransition } from "@/components/layout/page-transition";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PillTabs } from "@/components/ui/pill-tabs";
import { FeatureStatCard } from "@/components/domain/feature-stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { useAppStore } from "@/lib/store/app-store";
import { MembershipValidity } from "@/components/domain/membership-picker";
import type { Customer } from "@/lib/types";
import { formatCurrency, formatDate, initials, todayIso } from "@/lib/utils";
import { toast } from "sonner";

const emptyNewCustomer = () => ({
  name: "",
  phone: "",
  email: "",
  membership: "none" as Customer["membership"],
  notes: "",
});

export default function OwnerCustomerPage() {
  const confirm = useConfirm();
  const router = useRouter();
  const CUSTOMERS = useAppStore((s) => s.customers);
  const STAFF = useAppStore((s) => s.staff);
  const addCustomer = useAppStore((s) => s.addCustomer);
  const updateCustomer = useAppStore((s) => s.updateCustomer);
  const deleteCustomer = useAppStore((s) => s.deleteCustomer);
  const mergeCustomers = useAppStore((s) => s.mergeCustomers);

  const [search, setSearch] = useState("");
  const [membershipFilter, setMembershipFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"name" | "visits" | "spent">("visits");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<"table" | "cards">("table");
  const [addOpen, setAddOpen] = useState(false);
  // A second tap while the first save is in flight must not save twice —
  // also drives the submit button's loading state, since a real backend
  // round-trip is no longer instant like the old mock store was.
  const [saving, setSaving] = useState(false);
  const [newCustomer, setNewCustomer] = useState(emptyNewCustomer);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState(emptyNewCustomer);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergeSearch, setMergeSearch] = useState("");

  // The header search's `?q=` seeds this page's own name/phone filter.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setSearch(q);
  }, []);

  const selected = selectedId
    ? (CUSTOMERS.find((c) => c.id === selectedId) ?? null)
    : null;

  const filtered = useMemo(() => {
    const list = CUSTOMERS.filter((c) => {
      const matchSearch =
        !search ||
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.phone.includes(search) ||
        c.email?.toLowerCase().includes(search.toLowerCase());
      const matchMembership =
        membershipFilter === "all" || c.membership === membershipFilter;
      return matchSearch && matchMembership;
    });
    return list.sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "visits") return b.visits - a.visits;
      return b.totalSpent - a.totalSpent;
    });
  }, [CUSTOMERS, search, membershipFilter, sortBy]);

  const stats = useMemo(() => ({
    total: CUSTOMERS.length,
    members: CUSTOMERS.filter((c) => c.membership !== "none").length,
    platinum: CUSTOMERS.filter((c) => c.membership === "platinum").length,
    avgSpend:
      CUSTOMERS.reduce((s, c) => s + c.totalSpent, 0) / Math.max(CUSTOMERS.length, 1),
  }), [CUSTOMERS]);

  function handleExport() {
    if (filtered.length === 0) {
      toast.error("No customers to export");
      return;
    }
    const headers = [
      "Name",
      "Phone",
      "Email",
      "Membership",
      "Membership Until",
      "Visits",
      "Total Spent",
      "Last Visit",
      "Preferred Barber",
    ];
    const rows = filtered.map((c) => [
      c.name,
      c.phone,
      c.email ?? "",
      c.membership,
      c.membershipUntil ?? "",
      String(c.visits),
      c.totalSpent.toFixed(2),
      c.lastVisit,
      STAFF.find((s) => s.id === c.preferredStaffId)?.name ?? "",
    ]);
    const csv = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","),
      )
      .join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `customers-${todayIso()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("Export ready", {
      description: `${filtered.length} customer record(s) downloaded`,
    });
  }

  function handleStartVisit(customer: Customer) {
    const params = new URLSearchParams({
      customerId: customer.id,
      name: customer.name,
      phone: customer.phone,
    });
    router.push(`/owner/queue?${params.toString()}`);
  }

  function handleDelete(customer: Customer) {
    confirm.ask({
      title: `Delete ${customer.name}?`,
      description:
        "Only works for a customer with no sales, bookings or queue history — merge them into another record instead if they have any.",
      confirmLabel: "Delete customer",
      run: async () => {
        const result = await deleteCustomer(customer.id);
        if (!result.ok) {
          toast.error("Couldn't delete the customer", { description: result.error });
          return;
        }
        toast.success("Customer deleted", { description: customer.name });
        setSelectedId(null);
      },
    });
  }

  function openMerge() {
    setMergeSearch("");
    setMergeOpen(true);
  }

  function handlePickMergeTarget(target: Customer) {
    if (!selected) return;
    confirm.ask({
      title: `Merge ${selected.name} into ${target.name}?`,
      description: `${selected.name}'s ${selected.visits} visit${selected.visits === 1 ? "" : "s"} and ${formatCurrency(selected.totalSpent)} spent move to ${target.name}, and this record is deleted. This can't be undone.`,
      confirmLabel: "Merge",
      run: async () => {
        const result = await mergeCustomers(target.id, selected.id);
        if (!result.ok) {
          toast.error("Couldn't merge the customers", { description: result.error });
          return;
        }
        toast.success("Customers merged", {
          description: `${selected.name} → ${target.name}`,
        });
        setMergeOpen(false);
        setSelectedId(null);
      },
    });
  }

  const mergeCandidates = useMemo(() => {
    if (!selected) return [];
    const q = mergeSearch.trim().toLowerCase();
    return CUSTOMERS.filter((c) => {
      if (c.id === selected.id) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.email?.toLowerCase().includes(q)
      );
    }).slice(0, 20);
  }, [CUSTOMERS, selected, mergeSearch]);

  async function handleAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!newCustomer.name.trim() || !newCustomer.phone.trim()) {
      toast.error("Name and phone are required");
      return;
    }
    setSaving(true);
    const result = await addCustomer({
      name: newCustomer.name.trim(),
      phone: newCustomer.phone.trim(),
      email: newCustomer.email.trim() || undefined,
      membership: newCustomer.membership,
      lastVisit: "",
      notes: newCustomer.notes.trim() || undefined,
    });
    setSaving(false);
    if (!result.ok) {
      // The form stays open so the details can be corrected.
      toast.error("Couldn't add the customer", { description: result.error });
      return;
    }
    toast.success("Customer added", { description: result.customer.name });
    setAddOpen(false);
    setNewCustomer(emptyNewCustomer());
  }

  function handleStartEdit(customer: Customer) {
    setEditForm({
      name: customer.name,
      phone: customer.phone,
      email: customer.email ?? "",
      membership: customer.membership,
      notes: customer.notes ?? "",
    });
    setEditing(true);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || saving) return;
    if (!editForm.name.trim() || !editForm.phone.trim()) {
      toast.error("Name and phone are required");
      return;
    }
    setSaving(true);
    const result = await updateCustomer(selected.id, {
      name: editForm.name.trim(),
      phone: editForm.phone.trim(),
      email: editForm.email.trim() || undefined,
      membership: editForm.membership,
      notes: editForm.notes.trim() || undefined,
    });
    setSaving(false);
    if (!result.ok) {
      toast.error("Couldn't save the customer", { description: result.error });
      return;
    }
    toast.success("Customer updated", { description: editForm.name.trim() });
    setEditing(false);
  }

  return (
    <>
      {confirm.node}
      <Topbar
        title="Customer CRM"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={handleExport} aria-label="Export customers">
              <Download className="h-4 w-4" />
              <span className="max-sm:sr-only">Export</span>
            </Button>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <UserPlus className="h-4 w-4" />
              <span className="max-sm:sr-only">Add Customer</span>
            </Button>
          </div>
        }
      />
      <PageTransition>
        <div className="mx-auto max-w-7xl space-y-5 p-4 md:p-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <FeatureStatCard
              icon={Users}
              tone="coral"
              value={String(stats.total)}
              label="Total customers"
              delay={0}
            />
            <FeatureStatCard
              icon={Star}
              tone="tangerine"
              value={String(stats.members)}
              label="Members"
              delay={0.05}
            />
            <FeatureStatCard
              icon={Crown}
              tone="sunyellow"
              value={String(stats.platinum)}
              label="Platinum"
              delay={0.1}
            />
            <FeatureStatCard
              icon={DollarSign}
              tone="charcoal"
              value={formatCurrency(stats.avgSpend)}
              label="Avg lifetime value"
              delay={0.15}
            />
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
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
            <Select
              aria-label="Sort customers"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="sm:w-auto"
            >
              <option value="visits">Sort by Visits</option>
              <option value="spent">Sort by Spend</option>
              <option value="name">Sort by Name</option>
            </Select>
            <PillTabs
              tabs={[
                { value: "table", label: "Table" },
                { value: "cards", label: "Cards" },
              ]}
              value={view}
              onChange={(v) => setView(v as "table" | "cards")}
              className="overflow-visible pb-0"
            />
          </div>

          {view === "table" ? (
            <div className="overflow-hidden rounded-2xl border-[var(--border-width)] border-[var(--border)] bg-[var(--bg-card)]">
              <div className="hidden grid-cols-[1fr_auto_auto_auto_auto] gap-4 border-b border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-3 text-xs font-medium uppercase tracking-wider text-[var(--text-faint)] lg:grid">
                <span>Customer</span>
                <span className="w-24 text-center">Membership</span>
                <span className="w-16 text-center">Visits</span>
                <span className="w-28 text-right">Total Spend</span>
                <span className="w-28 text-right">Last Visit</span>
              </div>
              <div className="divide-y divide-[var(--border)]">
                {filtered.map((customer, i) => (
                  <motion.button
                    key={customer.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: Math.min(i * 0.015, 0.4) }}
                    onClick={() => setSelectedId(customer.id)}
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
                    <div className="hidden w-24 justify-center lg:flex">
                      <StatusBadge status={customer.membership} />
                    </div>
                    <span className="hidden w-16 text-center text-sm lg:block">
                      {customer.visits}
                    </span>
                    <span className="hidden w-28 text-right text-sm font-medium text-[var(--gold-soft)] lg:block">
                      {formatCurrency(customer.totalSpent)}
                    </span>
                    <span className="hidden w-28 text-right text-xs text-[var(--text-faint)] lg:block">
                      {customer.lastVisit ? formatDate(customer.lastVisit) : "—"}
                    </span>
                    <div className="flex flex-col items-end gap-1 lg:hidden">
                      <StatusBadge status={customer.membership} />
                      <span className="text-xs text-[var(--text-faint)]">
                        {customer.visits} visits · {formatCurrency(customer.totalSpent)}
                      </span>
                    </div>
                  </motion.button>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.slice(0, 24).map((customer, i) => (
                <motion.button
                  key={customer.id}
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.02 }}
                  onClick={() => setSelectedId(customer.id)}
                  className="card-surface p-4 text-left transition hover:border-[var(--gold)]/30"
                >
                  <div className="mb-3 flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--gold)]/15 font-display text-sm font-bold text-[var(--gold-soft)]">
                      {initials(customer.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{customer.name}</p>
                      <StatusBadge status={customer.membership} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-[var(--bg-muted)] p-2">
                      <p className="text-[var(--text-faint)]">Visits</p>
                      <p className="font-semibold">{customer.visits}</p>
                    </div>
                    <div className="rounded-lg bg-[var(--bg-muted)] p-2">
                      <p className="text-[var(--text-faint)]">Spent</p>
                      <p className="font-semibold text-[var(--gold-soft)]">
                        {formatCurrency(customer.totalSpent)}
                      </p>
                    </div>
                  </div>
                </motion.button>
              ))}
            </div>
          )}

          {filtered.length === 0 && (
            <Card className="py-4">
              <EmptyState
                icon={Users}
                title="No customers found"
                description="Try a different search or filter, or add your first customer."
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
        onOpenChange={(open) => {
          if (!open) {
            setSelectedId(null);
            setEditing(false);
          }
        }}
        title={editing ? `Edit ${selected?.name ?? ""}` : selected?.name}
      >
        {selected && !editing && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--gold)]/15 font-display text-lg font-bold text-[var(--gold-soft)]">
                {initials(selected.name)}
              </div>
              <div className="min-w-0 flex-1">
                <StatusBadge status={selected.membership} />
                <MembershipValidity customer={selected} />
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  Last visit{" "}
                  {selected.lastVisit ? formatDate(selected.lastVisit) : "—"}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleStartEdit(selected)}
              >
                <Pencil className="h-4 w-4" />
                Edit
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[var(--bg-muted)] p-3">
                <p className="text-xs text-[var(--text-faint)]">Visits</p>
                <p className="font-display text-xl font-semibold">{selected.visits}</p>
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
                  {STAFF.find((s) => s.id === selected.preferredStaffId)?.name ?? "—"}
                </p>
              )}
            </div>

            {selected.notes && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-muted)]/60 p-3">
                <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[var(--text-faint)]">
                  <StickyNote className="h-3.5 w-3.5" />
                  Notes
                </p>
                <p className="whitespace-pre-wrap text-sm text-[var(--text-muted)]">
                  {selected.notes}
                </p>
              </div>
            )}

            <Button
              variant="secondary"
              className="w-full"
              onClick={() => handleStartVisit(selected)}
            >
              <Ticket className="h-4 w-4" />
              Start a Visit
            </Button>

            <div className="flex gap-2 border-t border-[var(--border)] pt-4">
              <Button variant="outline" className="flex-1" onClick={openMerge}>
                <GitMerge className="h-4 w-4" />
                Merge Duplicate
              </Button>
              <Button
                variant="outline"
                className="flex-1 border-[var(--danger)]/30 text-[var(--danger)] hover:bg-[var(--danger)]/10"
                onClick={() => handleDelete(selected)}
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </Button>
            </div>
          </div>
        )}

        {selected && editing && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div>
              <Label htmlFor="edit-name">Name</Label>
              <Input
                id="edit-name"
                value={editForm.name}
                onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
            </div>
            <div>
              <Label htmlFor="edit-phone">Phone</Label>
              <Input
                id="edit-phone"
                inputMode="tel"
                value={editForm.phone}
                onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
                required
              />
            </div>
            <div>
              <Label htmlFor="edit-email">Email (optional)</Label>
              <Input
                id="edit-email"
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
              />
            </div>
            <div>
              <Label htmlFor="edit-membership">Membership</Label>
              <Select
                id="edit-membership"
                value={editForm.membership}
                onChange={(e) =>
                  setEditForm((f) => ({
                    ...f,
                    membership: e.target.value as Customer["membership"],
                  }))
                }
              >
                <option value="none">Walk-in</option>
                <option value="silver">Silver</option>
                <option value="gold">Gold</option>
                <option value="platinum">Platinum</option>
              </Select>
              <p className="mt-1.5 text-xs text-[var(--text-faint)]">
                Changing this starts a new 1-year membership without charging the
                customer or recording a sale. For a paid one, use POS instead.
              </p>
            </div>
            <div>
              <Label htmlFor="edit-notes">Notes (optional)</Label>
              <Textarea
                id="edit-notes"
                rows={3}
                value={editForm.notes}
                onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="e.g. Allergic to certain products, prefers quiet chair, regular Friday 5pm…"
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                className="flex-1"
                onClick={() => setEditing(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" className="flex-1" loading={saving}>
                {saving ? "Saving…" : "Save Changes"}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Add Customer"
        description="Create a CRM record for a customer directly."
      >
        <form onSubmit={handleAddCustomer} className="space-y-4">
          <div>
            <Label htmlFor="new-name">Name</Label>
            <Input
              id="new-name"
              value={newCustomer.name}
              onChange={(e) =>
                setNewCustomer((f) => ({ ...f, name: e.target.value }))
              }
              placeholder="Full name"
              required
            />
          </div>
          <div>
            <Label htmlFor="new-phone">Phone</Label>
            <Input
              id="new-phone"
              inputMode="tel"
              value={newCustomer.phone}
              onChange={(e) =>
                setNewCustomer((f) => ({ ...f, phone: e.target.value }))
              }
              placeholder="+60 12-345 6789"
              required
            />
          </div>
          <div>
            <Label htmlFor="new-email">Email (optional)</Label>
            <Input
              id="new-email"
              type="email"
              value={newCustomer.email}
              onChange={(e) =>
                setNewCustomer((f) => ({ ...f, email: e.target.value }))
              }
            />
          </div>
          <div>
            <Label htmlFor="new-membership">Membership</Label>
            <Select
              id="new-membership"
              value={newCustomer.membership}
              onChange={(e) =>
                setNewCustomer((f) => ({
                  ...f,
                  membership: e.target.value as Customer["membership"],
                }))
              }
            >
              <option value="none">Walk-in</option>
              <option value="silver">Silver</option>
              <option value="gold">Gold</option>
              <option value="platinum">Platinum</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="new-notes">Notes (optional)</Label>
            <Textarea
              id="new-notes"
              rows={3}
              value={newCustomer.notes}
              onChange={(e) =>
                setNewCustomer((f) => ({ ...f, notes: e.target.value }))
              }
            />
          </div>
          <Button type="submit" className="w-full" size="lg" loading={saving}>
            {saving ? "Adding…" : "Add Customer"}
          </Button>
        </form>
      </Modal>

      <Modal
        open={mergeOpen}
        onOpenChange={setMergeOpen}
        title={selected ? `Merge ${selected.name} into…` : "Merge"}
        description="Pick the record to keep — this one's history moves there and it's deleted."
      >
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
            <Input
              className="pl-10"
              placeholder="Search name, phone, or email…"
              value={mergeSearch}
              onChange={(e) => setMergeSearch(e.target.value)}
              autoFocus
            />
          </div>
          <div className="max-h-80 space-y-1 overflow-y-auto">
            {mergeCandidates.map((c) => (
              <button
                key={c.id}
                onClick={() => handlePickMergeTarget(c)}
                className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition hover:bg-[var(--bg-muted)]"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--gold)]/15 font-display text-xs font-semibold text-[var(--gold-soft)]">
                  {initials(c.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{c.name}</p>
                  <p className="truncate text-xs text-[var(--text-faint)]">
                    {c.phone}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-[var(--text-faint)]">
                  {c.visits} visits
                </span>
              </button>
            ))}
            {mergeCandidates.length === 0 && (
              <p className="py-6 text-center text-sm text-[var(--text-muted)]">
                No other customers found.
              </p>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}
