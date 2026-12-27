"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Archive, Bell, Building2, Download, Eye, KeyRound, Plus, Receipt, RotateCcw, Search } from "lucide-react";
import { Topbar } from "@/components/layout/app-shell";
import { PageTransition } from "@/components/layout/page-transition";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Input, Label, Select } from "@/components/ui/input";
import { PillTabs } from "@/components/ui/pill-tabs";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TenantCredentials } from "@/components/domain/tenant-credentials";
import { EmptyState } from "@/components/ui/empty-state";
import { downloadInvoicePdf } from "@/lib/billing/invoice-pdf";
import { usePlatformStore } from "@/lib/store/platform-store";
import { sendTenantWelcomeEmail } from "@/lib/email/tenant-client";
import { startSupportSession } from "@/lib/support/actions";
import { OWNER_LOGINS_ARE_LIVE, ownerEmailProblem } from "@/lib/tenant-onboarding";
import type { Tenant } from "@/lib/types";
import { formatCurrency, formatDate, todayIso } from "@/lib/utils";
import { toast } from "sonner";

type StatusFilter = "all" | Tenant["status"];

function planVariant(plan: string): "gold" | "info" | "default" {
  if (plan === "Enterprise") return "gold";
  if (plan === "Growth") return "info";
  return "default";
}

function trialUrgency(
  trialEndsAt?: string,
): { label: string; variant: "danger" | "warning" } | null {
  if (!trialEndsAt) return null;
  const days = Math.ceil(
    (new Date(trialEndsAt).getTime() - new Date(todayIso()).getTime()) /
      86400000,
  );
  if (days < 0) return { label: "Expired", variant: "danger" };
  if (days <= 3) return { label: `${days}d left`, variant: "warning" };
  return null;
}

/** Left-edge accent colour per tenant status — read at a glance down the table. */
const ROW_ACCENT: Record<string, string> = {
  active: "var(--success)",
  trial: "var(--info)",
  suspended: "var(--danger)",
};

const emptyAddForm = {
  businessName: "",
  ownerName: "",
  ownerEmail: "",
  packageId: "",
  billing: "monthly" as "monthly" | "yearly",
  startAs: "trial" as "trial" | "active",
  branches: 1,
  staff: 1,
  // Only on by default once the login it emails actually works.
  emailOwner: OWNER_LOGINS_ARE_LIVE,
};

export default function SuperAdminTenantPage() {
  const tenants = usePlatformStore((s) => s.tenants);
  const packages = usePlatformStore((s) => s.packages);
  const addTenant = usePlatformStore((s) => s.addTenant);
  const updateTenant = usePlatformStore((s) => s.updateTenant);
  const changeTenantPlan = usePlatformStore((s) => s.changeTenantPlan);
  const convertTrialToActive = usePlatformStore((s) => s.convertTrialToActive);
  const suspendTenant = usePlatformStore((s) => s.suspendTenant);
  const activateTenant = usePlatformStore((s) => s.activateTenant);
  const archiveTenant = usePlatformStore((s) => s.archiveTenant);
  const restoreTenant = usePlatformStore((s) => s.restoreTenant);
  const resetOwnerPassword = usePlatformStore((s) => s.resetOwnerPassword);
  const invoices = usePlatformStore((s) => s.invoices);
  const markInvoicePaid = usePlatformStore((s) => s.markInvoicePaid);
  const remindInvoice = usePlatformStore((s) => s.remindInvoice);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [showArchived, setShowArchived] = useState(false);
  const [selected, setSelected] = useState<Tenant | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<Tenant | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Tenant | null>(null);
  const [editForm, setEditForm] = useState<{
    name: string;
    ownerEmail: string;
    branches: number;
    staff: number;
  } | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  // Just-onboarded (or just-reset) tenant whose login details are on screen —
  // carries the one-time password itself, since the stored tenant never does.
  const [credentialsFor, setCredentialsFor] = useState<{
    tenant: Tenant;
    tempPassword: string;
    fresh: boolean;
  } | null>(null);
  const [resetTarget, setResetTarget] = useState<Tenant | null>(null);
  const [addForm, setAddForm] = useState(emptyAddForm);
  const [planModal, setPlanModal] = useState<Tenant | null>(null);
  const [planForm, setPlanForm] = useState({
    packageId: "",
    billing: "monthly" as "monthly" | "yearly",
  });

  const archivedCount = useMemo(
    () => tenants.filter((t) => t.archived).length,
    [tenants],
  );

  const liveTenants = useMemo(() => tenants.filter((t) => !t.archived), [tenants]);
  const activeTenantCount = liveTenants.filter((t) => t.status === "active").length;
  const trialTenantCount = liveTenants.filter((t) => t.status === "trial").length;
  const suspendedTenantCount = liveTenants.filter((t) => t.status === "suspended").length;

  // Search + archived visibility first, so status-tab counts reflect what
  // search/archive already narrowed down — same logic as `filtered` below,
  // just split so each status pill can show its own count.
  const searched = useMemo(() => {
    return tenants.filter((t) => {
      if (!showArchived && t.archived) return false;
      const q = search.toLowerCase();
      return (
        t.name.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        t.ownerEmail.toLowerCase().includes(q) ||
        t.ownerName.toLowerCase().includes(q)
      );
    });
  }, [tenants, search, showArchived]);

  const filtered = useMemo(
    () =>
      statusFilter === "all"
        ? searched
        : searched.filter((t) => t.status === statusFilter),
    [searched, statusFilter],
  );

  function openTenant(tenant: Tenant) {
    setSelected(tenant);
    setEditForm({
      name: tenant.name,
      ownerEmail: tenant.ownerEmail,
      branches: tenant.branches,
      staff: tenant.staff,
    });
  }

  async function saveTenant() {
    if (!selected || !editForm) return;
    if (!editForm.name.trim()) {
      toast.error("Business name is required");
      return;
    }
    const emailProblem = ownerEmailProblem(editForm.ownerEmail, tenants, selected.id);
    if (emailProblem) {
      toast.error("Owner email", { description: emailProblem });
      return;
    }
    const result = await updateTenant(selected.id, {
      name: editForm.name,
      ownerEmail: editForm.ownerEmail,
    });
    if (!result.ok) {
      toast.error("Could not update tenant", { description: result.error });
      return;
    }
    const fresh = usePlatformStore.getState().tenants.find((t) => t.id === selected.id);
    if (fresh) openTenant(fresh);
    toast.success("Tenant updated", { description: editForm.name });
  }

  async function handleAddTenant() {
    if (!addForm.businessName.trim()) {
      toast.error("Business name is required");
      return;
    }
    if (!addForm.ownerName.trim()) {
      toast.error("Owner name is required");
      return;
    }
    const emailProblem = ownerEmailProblem(addForm.ownerEmail, tenants);
    if (emailProblem) {
      toast.error("Owner email", { description: emailProblem });
      return;
    }
    const pkgId = addForm.packageId || packages[0]?.id;
    if (!pkgId) return;
    const pkg = packages.find((p) => p.id === pkgId);
    if (pkg && addForm.branches > pkg.maxBranches) {
      toast.error("Branch count exceeds plan limit", {
        description: `${pkg.name} allows up to ${pkg.maxBranches} branches.`,
      });
      return;
    }
    if (pkg && addForm.staff > pkg.maxStaff) {
      toast.error("Staff count exceeds plan limit", {
        description: `${pkg.name} allows up to ${pkg.maxStaff} staff.`,
      });
      return;
    }
    const result = await addTenant({ ...addForm, packageId: pkgId });
    if (!result.ok) {
      toast.error("Could not onboard tenant", { description: result.error });
      return;
    }
    const { tenant } = result;
    toast.success("Tenant onboarded", {
      description: `${tenant.name} · ${tenant.status === "trial" ? "Trial" : "Active"}`,
    });
    setAddOpen(false);
    setAddForm(emptyAddForm);
    setCredentialsFor({ tenant, tempPassword: result.tempPassword, fresh: true });
    if (addForm.emailOwner) {
      void sendTenantWelcomeEmail({
        ...tenant,
        ownerAccount: tenant.ownerAccount
          ? { ...tenant.ownerAccount, tempPassword: result.tempPassword }
          : undefined,
      });
    }
  }

  async function handleViewAsTenant(tenant: Tenant) {
    const result = await startSupportSession(tenant.id);
    // Only reached on failure — success redirects away before returning.
    if (result && !result.ok) {
      toast.error("Could not view as this tenant", { description: result.error });
    }
  }

  async function handleMarkPaid(invoiceId: string) {
    const result = await markInvoicePaid(invoiceId);
    if (!result.ok) {
      toast.error("Could not mark this paid", { description: result.error });
      return;
    }
    toast.success("Invoice marked as paid");
  }

  async function handleRemind(invoiceId: string) {
    const result = await remindInvoice(invoiceId);
    if (!result.ok) {
      toast.error("Could not send reminder", { description: result.error });
      return;
    }
    toast.success("Reminder sent", { description: "The owner will see it on their notification bell" });
  }

  async function handleResetPassword(tenant: Tenant) {
    const result = await resetOwnerPassword(tenant.id);
    if (!result.ok) {
      toast.error("Could not reset password", { description: result.error });
      return;
    }
    toast.success("New temporary password issued", { description: tenant.name });
    setCredentialsFor({ tenant: result.tenant, tempPassword: result.tempPassword, fresh: false });
  }

  function openChangePlan(tenant: Tenant) {
    setPlanModal(tenant);
    setPlanForm({ packageId: tenant.packageId, billing: tenant.billing });
  }

  async function handleChangePlan() {
    if (!planModal) return;
    const newPkg = packages.find((p) => p.id === planForm.packageId);
    if (newPkg && planModal.branches > newPkg.maxBranches) {
      toast.error("Cannot switch plan", {
        description: `${planModal.name} has ${planModal.branches} branches — ${newPkg.name} allows only ${newPkg.maxBranches}.`,
      });
      return;
    }
    if (newPkg && planModal.staff > newPkg.maxStaff) {
      toast.error("Cannot switch plan", {
        description: `${planModal.name} has ${planModal.staff} staff — ${newPkg.name} allows only ${newPkg.maxStaff}.`,
      });
      return;
    }
    const result = await changeTenantPlan(planModal.id, planForm.packageId, planForm.billing);
    if (!result.ok) {
      toast.error("Could not change plan", { description: result.error });
      return;
    }
    toast.success("Plan updated", { description: planModal.name });
    setPlanModal(null);
    if (selected?.id === planModal.id) {
      const fresh = usePlatformStore
        .getState()
        .tenants.find((t) => t.id === planModal.id);
      if (fresh) openTenant(fresh);
    }
  }

  async function handleConvertTrial(tenant: Tenant) {
    const result = await convertTrialToActive(tenant.id);
    if (!result.ok) {
      toast.error("Could not convert trial", { description: result.error });
      return;
    }
    toast.success("Trial converted", { description: tenant.name });
    if (selected?.id === tenant.id) {
      const fresh = usePlatformStore
        .getState()
        .tenants.find((t) => t.id === tenant.id);
      if (fresh) openTenant(fresh);
    }
  }

  async function handleSuspend(tenant: Tenant) {
    const result = await suspendTenant(tenant.id);
    if (!result.ok) {
      toast.error("Could not suspend tenant", { description: result.error });
      return;
    }
    toast.success("Tenant suspended", { description: tenant.name });
    if (selected?.id === tenant.id) {
      const fresh = usePlatformStore
        .getState()
        .tenants.find((t) => t.id === tenant.id);
      if (fresh) openTenant(fresh);
    }
  }

  async function handleArchive(tenant: Tenant) {
    const result = await archiveTenant(tenant.id);
    if (!result.ok) {
      toast.error("Could not archive tenant", { description: result.error });
      return;
    }
    toast.success("Tenant archived", {
      description: `${tenant.name} moved out of the active list`,
    });
    setSelected(null);
    setEditForm(null);
  }

  async function handleRestore(tenant: Tenant) {
    const result = await restoreTenant(tenant.id);
    if (!result.ok) {
      toast.error("Could not restore tenant", { description: result.error });
      return;
    }
    toast.success("Tenant restored", { description: tenant.name });
    if (selected?.id === tenant.id) {
      const fresh = usePlatformStore
        .getState()
        .tenants.find((t) => t.id === tenant.id);
      if (fresh) openTenant(fresh);
    }
  }

  async function handleActivate(tenant: Tenant) {
    const result = await activateTenant(tenant.id);
    if (!result.ok) {
      toast.error("Could not activate tenant", { description: result.error });
      return;
    }
    toast.success("Tenant activated", { description: tenant.name });
    if (selected?.id === tenant.id) {
      const fresh = usePlatformStore
        .getState()
        .tenants.find((t) => t.id === tenant.id);
      if (fresh) openTenant(fresh);
    }
  }

  return (
    <>
      <Topbar
        title="Tenants"
        actions={
          <div className="flex items-center gap-3">
            <span className="text-xs text-[var(--text-faint)]">
              {filtered.length} of {tenants.length - archivedCount}
            </span>
            {archivedCount > 0 && (
              <Button
                variant={showArchived ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setShowArchived((v) => !v)}
              >
                <Archive className="h-4 w-4" />
                {showArchived ? "Hide" : "Show"} archived ({archivedCount})
              </Button>
            )}
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Tenant
            </Button>
          </div>
        }
      />
      <PageTransition>
        <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Total", value: liveTenants.length },
              { label: "Active", value: activeTenantCount },
              { label: "Trial", value: trialTenantCount },
              { label: "Suspended", value: suspendedTenantCount },
            ].map((tile) => (
              <div
                key={tile.label}
                className="card-surface flex flex-col items-center gap-0.5 py-4 text-center"
              >
                <p className="font-display text-2xl font-bold">{tile.value}</p>
                <p className="text-xs text-[var(--text-faint)]">{tile.label}</p>
              </div>
            ))}
          </div>

          <Card>
            <CardHeader>
              <div className="flex w-full flex-col gap-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Building2 className="h-5 w-5 text-[var(--gold-soft)]" />
                    All Tenants
                  </CardTitle>
                  <div className="relative sm:w-64">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
                    <Input
                      placeholder="Search tenants..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>
                <PillTabs
                  tabs={[
                    { value: "all", label: "All statuses", count: searched.length },
                    {
                      value: "active",
                      label: "Active",
                      count: searched.filter((t) => t.status === "active").length,
                    },
                    {
                      value: "trial",
                      label: "Trial",
                      count: searched.filter((t) => t.status === "trial").length,
                    },
                    {
                      value: "suspended",
                      label: "Suspended",
                      count: searched.filter((t) => t.status === "suspended").length,
                    },
                  ]}
                  value={statusFilter}
                  onChange={(v) => setStatusFilter(v as StatusFilter)}
                />
              </div>
            </CardHeader>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-left text-xs uppercase tracking-wider text-[var(--text-faint)]">
                    <th className="pb-3 pl-3 pr-4 font-medium">Tenant</th>
                    <th className="pb-3 pr-4 font-medium">Owner</th>
                    <th className="pb-3 pr-4 font-medium">Package</th>
                    <th className="pb-3 pr-4 font-medium">Status</th>
                    <th className="pb-3 pr-4 font-medium">MRR</th>
                    <th className="pb-3 pr-4 font-medium">Trial Ends</th>
                    <th className="pb-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((tenant, i) => (
                    <motion.tr
                      key={tenant.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.03 }}
                      className="border-b border-[var(--border)]/50 last:border-0 hover:bg-[var(--bg-muted)]/30"
                      style={{
                        boxShadow: `inset 3px 0 0 ${
                          tenant.archived ? "var(--text-faint)" : (ROW_ACCENT[tenant.status] ?? "transparent")
                        }`,
                      }}
                    >
                      <td className="py-3.5 pl-3 pr-4">
                        <div>
                          <p className="font-medium">{tenant.name}</p>
                          <p className="text-xs text-[var(--text-faint)]">
                            {tenant.slug}
                          </p>
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <p className="text-sm">{tenant.ownerName}</p>
                        <p className="text-xs text-[var(--text-faint)]">
                          {tenant.ownerEmail}
                        </p>
                        {tenant.ownerAccount?.status === "awaiting-first-login" && (
                          <Badge variant="warning" className="mt-1">
                            Awaiting first login
                          </Badge>
                        )}
                      </td>
                      <td className="py-3.5 pr-4">
                        <Badge variant={planVariant(tenant.plan)}>
                          {tenant.plan}
                        </Badge>
                      </td>
                      <td className="py-3.5 pr-4">
                        <StatusBadge status={tenant.status} />
                      </td>
                      <td className="py-3.5 pr-4 font-medium">
                        {tenant.mrr > 0 ? formatCurrency(tenant.mrr) : "—"}
                      </td>
                      <td className="py-3.5 pr-4 text-[var(--text-muted)]">
                        <div className="flex items-center gap-2">
                          {tenant.trialEndsAt
                            ? formatDate(tenant.trialEndsAt)
                            : "—"}
                          {(() => {
                            const urgency = trialUrgency(tenant.trialEndsAt);
                            return urgency ? (
                              <Badge variant={urgency.variant}>
                                {urgency.label}
                              </Badge>
                            ) : null;
                          })()}
                        </div>
                      </td>
                      <td className="py-3.5">
                        <div className="flex flex-wrap items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openTenant(tenant)}
                          >
                            View
                          </Button>
                          {tenant.archived ? (
                            <Button
                              variant="success"
                              size="sm"
                              onClick={() => handleRestore(tenant)}
                            >
                              <RotateCcw className="h-4 w-4" />
                              Restore
                            </Button>
                          ) : (
                            <>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => openChangePlan(tenant)}
                              >
                                Plan
                              </Button>
                              {tenant.status === "trial" && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => handleConvertTrial(tenant)}
                                >
                                  Convert
                                </Button>
                              )}
                              {tenant.status === "suspended" ? (
                                <Button
                                  variant="success"
                                  size="sm"
                                  onClick={() => handleActivate(tenant)}
                                >
                                  Activate
                                </Button>
                              ) : (
                                <Button
                                  variant="danger"
                                  size="sm"
                                  onClick={() => setSuspendTarget(tenant)}
                                >
                                  Suspend
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setArchiveTarget(tenant)}
                              >
                                <Archive className="h-4 w-4" />
                                Archive
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-4">
                        <EmptyState
                          icon={Building2}
                          title="No tenants match your filters"
                          description="Try a different search, plan or status filter."
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </PageTransition>

      <Modal
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Add Tenant"
        description="Onboard a shop owner subscription"
        className="max-w-lg"
      >
        <div className="space-y-4">
          <div>
            <Label>Business Name</Label>
            <Input
              value={addForm.businessName}
              onChange={(e) =>
                setAddForm({ ...addForm, businessName: e.target.value })
              }
              placeholder="Sharp Cuts KL"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label>Owner Name</Label>
              <Input
                value={addForm.ownerName}
                onChange={(e) =>
                  setAddForm({ ...addForm, ownerName: e.target.value })
                }
              />
            </div>
            <div>
              <Label>Owner Email</Label>
              <Input
                type="email"
                value={addForm.ownerEmail}
                onChange={(e) =>
                  setAddForm({ ...addForm, ownerEmail: e.target.value })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label>Package</Label>
              <Select
                value={addForm.packageId || packages[0]?.id || ""}
                onChange={(e) =>
                  setAddForm({ ...addForm, packageId: e.target.value })
                }
              >
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatCurrency(p.price)}/mo
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Billing</Label>
              <Select
                value={addForm.billing}
                onChange={(e) =>
                  setAddForm({
                    ...addForm,
                    billing: e.target.value as "monthly" | "yearly",
                  })
                }
              >
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <Label>Start As</Label>
              <Select
                value={addForm.startAs}
                onChange={(e) =>
                  setAddForm({
                    ...addForm,
                    startAs: e.target.value as "trial" | "active",
                  })
                }
              >
                <option value="trial">Trial</option>
                <option value="active">Active (paid)</option>
              </Select>
            </div>
            <div>
              <Label>Branches</Label>
              <Input
                type="number"
                min={1}
                value={addForm.branches}
                onChange={(e) =>
                  setAddForm({
                    ...addForm,
                    branches: Number(e.target.value) || 1,
                  })
                }
              />
            </div>
            <div>
              <Label>Staff</Label>
              <Input
                type="number"
                min={1}
                value={addForm.staff}
                onChange={(e) =>
                  setAddForm({
                    ...addForm,
                    staff: Number(e.target.value) || 1,
                  })
                }
              />
            </div>
          </div>
          {(() => {
            const pkg = packages.find(
              (p) => p.id === (addForm.packageId || packages[0]?.id),
            );
            return pkg ? (
              <p className="text-xs text-[var(--text-faint)]">
                {pkg.name} allows up to {pkg.maxBranches} branches and{" "}
                {pkg.maxStaff} staff.
              </p>
            ) : null;
          })()}
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-muted)]/50 px-3 py-3">
            <input
              type="checkbox"
              checked={addForm.emailOwner}
              onChange={(e) => setAddForm({ ...addForm, emailOwner: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-[var(--border)] accent-[var(--gold)]"
            />
            <span className="text-sm">
              <span className="font-medium">Email the login to the owner</span>
              <span className="mt-0.5 block text-xs text-[var(--text-muted)]">
                {OWNER_LOGINS_ARE_LIVE
                  ? "Sends their sign-in link, email and temporary password"
                  : "Off for now: the owner login isn't live yet, so an emailed password wouldn't work"}
              </span>
            </span>
          </label>
          <Button className="w-full" onClick={handleAddTenant}>
            Onboard Tenant
          </Button>
        </div>
      </Modal>

      <Modal
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
            setEditForm(null);
          }
        }}
        title={selected?.name}
        description={`Owner: ${selected?.ownerName} · Joined ${selected ? formatDate(selected.createdAt) : ""}`}
        className="max-w-xl"
      >
        {editForm && selected && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label>Business Name</Label>
                <Input
                  value={editForm.name}
                  onChange={(e) =>
                    setEditForm({ ...editForm, name: e.target.value })
                  }
                />
              </div>
              <div>
                <Label>Owner Email</Label>
                <Input
                  type="email"
                  value={editForm.ownerEmail}
                  onChange={(e) =>
                    setEditForm({ ...editForm, ownerEmail: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label>Branches</Label>
                <Input type="number" value={editForm.branches} disabled />
              </div>
              <div>
                <Label>Staff</Label>
                <Input type="number" value={editForm.staff} disabled />
              </div>
            </div>
            {(() => {
              const pkg = packages.find((p) => p.id === selected.packageId);
              return pkg ? (
                <p className="-mt-2 text-xs text-[var(--text-faint)]">
                  Counted from this tenant's own branches and team — {pkg.name}{" "}
                  allows up to {pkg.maxBranches} branches and {pkg.maxStaff} staff.
                </p>
              ) : null;
            })()}

            <div className="rounded-xl bg-[var(--bg-muted)] px-4 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={selected.status} />
                <Badge variant={planVariant(selected.plan)}>{selected.plan}</Badge>
                <Badge variant="default">{selected.billing}</Badge>
                {selected.archived && <Badge variant="danger">Archived</Badge>}
              </div>
              <div className="mt-2 grid gap-1 text-[var(--text-muted)]">
                <p>
                  MRR:{" "}
                  <span className="font-medium text-[var(--text)]">
                    {selected.mrr > 0
                      ? `${formatCurrency(selected.mrr)}/mo`
                      : "—"}
                  </span>
                </p>
                {selected.trialEndsAt && (
                  <p className="flex items-center gap-2">
                    Trial ends:{" "}
                    <span className="font-medium text-[var(--text)]">
                      {formatDate(selected.trialEndsAt)}
                    </span>
                    {(() => {
                      const urgency = trialUrgency(selected.trialEndsAt);
                      return urgency ? (
                        <Badge variant={urgency.variant}>{urgency.label}</Badge>
                      ) : null;
                    })()}
                  </p>
                )}
                {selected.updatedAt && (
                  <p>
                    Last updated:{" "}
                    <span className="font-medium text-[var(--text)]">
                      {new Date(selected.updatedAt).toLocaleString()}
                    </span>
                  </p>
                )}
                {selected.archivedAt && (
                  <p>
                    Archived on:{" "}
                    <span className="font-medium text-[var(--text)]">
                      {formatDate(selected.archivedAt)}
                    </span>
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Receipt className="h-4 w-4 text-[var(--gold-soft)]" />
                Invoices
              </p>
              <div className="space-y-2">
                {invoices
                  .filter((i) => i.tenantId === selected.id)
                  .map((invoice) => (
                    <div
                      key={invoice.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-muted)] px-3 py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-medium">
                          {new Date(invoice.period).toLocaleDateString("en-MY", {
                            month: "long",
                            year: "numeric",
                          })}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {formatCurrency(invoice.amount)} · due {formatDate(invoice.dueAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={invoice.status} />
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => downloadInvoicePdf(invoice)}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        {invoice.status !== "paid" && (
                          <>
                            <Button size="sm" variant="ghost" onClick={() => handleRemind(invoice.id)}>
                              <Bell className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="secondary" onClick={() => handleMarkPaid(invoice.id)}>
                              Mark as Paid
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                {invoices.filter((i) => i.tenantId === selected.id).length === 0 && (
                  <EmptyState
                    icon={Receipt}
                    title="No invoices yet"
                    description="Invoices will show up here once this tenant is billed."
                  />
                )}
              </div>
            </div>

            <div className="space-y-2">
              <p className="flex items-center gap-2 text-sm font-medium">
                <KeyRound className="h-4 w-4 text-[var(--gold-soft)]" />
                Owner login
              </p>
              <TenantCredentials
                tenant={selected}
                onReset={selected.archived ? undefined : () => setResetTarget(selected)}
              />
              {selected.ownerAccount?.tempPassword && !selected.archived && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="w-full"
                  onClick={() => setResetTarget(selected)}
                >
                  Issue a different temporary password
                </Button>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              {selected.archived ? (
                <Button
                  className="flex-1"
                  variant="success"
                  onClick={() => handleRestore(selected)}
                >
                  <RotateCcw className="h-4 w-4" />
                  Restore Tenant
                </Button>
              ) : (
                <>
                  <Button className="flex-1" onClick={saveTenant}>
                    Save Changes
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => handleViewAsTenant(selected)}
                  >
                    <Eye className="h-4 w-4" />
                    View as Tenant
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => openChangePlan(selected)}
                  >
                    Change Plan
                  </Button>
                  {selected.status === "trial" && (
                    <Button
                      variant="secondary"
                      onClick={() => handleConvertTrial(selected)}
                    >
                      Convert Trial
                    </Button>
                  )}
                  {selected.status === "suspended" ? (
                    <Button
                      variant="success"
                      onClick={() => handleActivate(selected)}
                    >
                      Activate
                    </Button>
                  ) : (
                    <Button
                      variant="danger"
                      onClick={() => setSuspendTarget(selected)}
                    >
                      Suspend
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    onClick={() => setArchiveTarget(selected)}
                  >
                    <Archive className="h-4 w-4" />
                    Archive
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={!!credentialsFor}
        onOpenChange={(open) => !open && setCredentialsFor(null)}
        title={credentialsFor?.fresh ? "Tenant onboarded" : "New temporary password"}
        description="Send these to the shop owner. The password is only shown now and is not kept."
        className="max-w-md"
      >
        {credentialsFor && (
          <div className="space-y-4">
            <TenantCredentials
              tenant={{
                ...credentialsFor.tenant,
                ownerAccount: credentialsFor.tenant.ownerAccount
                  ? { ...credentialsFor.tenant.ownerAccount, tempPassword: credentialsFor.tempPassword }
                  : undefined,
              }}
              onReset={() => setResetTarget(credentialsFor.tenant)}
            />
            <Button className="w-full" onClick={() => setCredentialsFor(null)}>
              Done
            </Button>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!resetTarget}
        onOpenChange={(open) => !open && setResetTarget(null)}
        title="Issue a new temporary password?"
        description={
          resetTarget
            ? `The current password for ${resetTarget.ownerName} stops working and they will be asked to set their own again on first sign-in.`
            : undefined
        }
        confirmLabel="Issue new password"
        confirmVariant="default"
        onConfirm={() => resetTarget && handleResetPassword(resetTarget)}
      />

      <ConfirmDialog
        open={!!suspendTarget}
        onOpenChange={(open) => !open && setSuspendTarget(null)}
        title="Suspend this tenant?"
        description={
          suspendTarget
            ? `${suspendTarget.name} will lose access immediately and its MRR will drop to zero. You can reactivate them any time.`
            : undefined
        }
        confirmLabel="Suspend"
        confirmVariant="danger"
        onConfirm={() => suspendTarget && handleSuspend(suspendTarget)}
      />

      <ConfirmDialog
        open={!!archiveTarget}
        onOpenChange={(open) => !open && setArchiveTarget(null)}
        title="Archive this tenant?"
        description={
          archiveTarget
            ? `${archiveTarget.name} will be offboarded and hidden from the active tenant list. Their record is kept and can be restored later.`
            : undefined
        }
        confirmLabel="Archive"
        confirmVariant="danger"
        onConfirm={() => archiveTarget && handleArchive(archiveTarget)}
      />

      <Modal
        open={!!planModal}
        onOpenChange={(open) => !open && setPlanModal(null)}
        title="Change Plan"
        description={planModal ? `Update subscription for ${planModal.name}` : ""}
        className="max-w-md"
      >
        <div className="space-y-4">
          <div>
            <Label>Package</Label>
            <Select
              value={planForm.packageId}
              onChange={(e) =>
                setPlanForm({ ...planForm, packageId: e.target.value })
              }
            >
              {packages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {formatCurrency(p.price)}/mo
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Billing Cycle</Label>
            <Select
              value={planForm.billing}
              onChange={(e) =>
                setPlanForm({
                  ...planForm,
                  billing: e.target.value as "monthly" | "yearly",
                })
              }
            >
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </Select>
          </div>
          <Button className="w-full" onClick={handleChangePlan}>
            Update Plan
          </Button>
        </div>
      </Modal>
    </>
  );
}
