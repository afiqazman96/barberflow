"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  CreditCard,
  FlaskConical,
  RefreshCw,
  Users,
  Ban,
} from "lucide-react";
import { Topbar } from "@/components/layout/app-shell";
import { PageTransition } from "@/components/layout/page-transition";
import { FeatureStatCard } from "@/components/domain/feature-stat-card";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Label, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { usePlatformStore } from "@/lib/store/platform-store";
import type { Tenant } from "@/lib/types";
import { formatCurrency, formatDate, todayIso } from "@/lib/utils";
import { toast } from "sonner";

function planVariant(plan: string): "gold" | "info" | "default" {
  if (plan === "Enterprise") return "gold";
  if (plan === "Growth") return "info";
  return "default";
}

/** Left-edge accent colour per tenant status — read at a glance down the table. */
const ROW_ACCENT: Record<string, string> = {
  active: "var(--success)",
  trial: "var(--info)",
  suspended: "var(--danger)",
};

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

export default function SuperAdminSubscriptionPage() {
  const tenants = usePlatformStore((s) => s.tenants);
  const packages = usePlatformStore((s) => s.packages);
  const totalMrr = usePlatformStore((s) => s.totalMrr);
  const trialCount = usePlatformStore((s) => s.trialCount);
  const changeTenantPlan = usePlatformStore((s) => s.changeTenantPlan);
  const convertTrialToActive = usePlatformStore((s) => s.convertTrialToActive);
  const activateTenant = usePlatformStore((s) => s.activateTenant);
  const suspendTenant = usePlatformStore((s) => s.suspendTenant);

  const [planModal, setPlanModal] = useState<Tenant | null>(null);
  const [planForm, setPlanForm] = useState({
    packageId: "",
    billing: "monthly" as "monthly" | "yearly",
  });
  const [suspendTarget, setSuspendTarget] = useState<Tenant | null>(null);

  const mrr = totalMrr();
  const trials = trialCount();
  // Archived tenants are offboarded: they don't belong in live billing.
  const liveTenants = useMemo(() => tenants.filter((t) => !t.archived), [tenants]);
  const activeCount = liveTenants.filter((t) => t.status === "active").length;
  const suspendedCount = liveTenants.filter((t) => t.status === "suspended").length;

  const mrrByPackage = useMemo(() => {
    return packages.map((pkg) => {
      const subs = liveTenants.filter(
        (t) => t.packageId === pkg.id && t.status === "active",
      );
      return {
        packageId: pkg.id,
        name: pkg.name,
        mrr: subs.reduce((sum, t) => sum + t.mrr, 0),
        count: subs.length,
      };
    });
  }, [packages, liveTenants]);

  const subscriptions = useMemo(
    () =>
      [...liveTenants].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    [liveTenants],
  );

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
  }

  async function handleConvert(tenant: Tenant) {
    const result = await convertTrialToActive(tenant.id);
    if (!result.ok) {
      toast.error("Could not convert trial", { description: result.error });
      return;
    }
    toast.success("Trial converted to active", { description: tenant.name });
  }

  async function handleActivate(tenant: Tenant) {
    const result = await activateTenant(tenant.id);
    if (!result.ok) {
      toast.error("Could not reactivate subscription", { description: result.error });
      return;
    }
    toast.success("Subscription reactivated", { description: tenant.name });
  }

  async function handleSuspend(tenant: Tenant) {
    const result = await suspendTenant(tenant.id);
    if (!result.ok) {
      toast.error("Could not suspend subscription", { description: result.error });
      return;
    }
    toast.success("Subscription suspended", { description: tenant.name });
  }

  return (
    <>
      <Topbar
        title="Subscription"
        actions={
          <span className="hidden text-xs text-[var(--text-faint)] sm:block">
            Billing Overview
          </span>
        }
      />
      <PageTransition>
        <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6">
          <Card className="border-[var(--gold)]/20 bg-[var(--gold)]/5">
            <p className="p-4 text-sm text-[var(--text-muted)]">
              Shop owners choose a plan on the{" "}
              <span className="font-medium text-[var(--gold-soft)]">
                Pricing
              </span>{" "}
              page, start a trial, then pay to become an active subscriber.
              MRR is calculated automatically from package pricing and billing
              cycle when a tenant converts from trial or is onboarded as active.
            </p>
          </Card>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <FeatureStatCard
              icon={CreditCard}
              tone="coral"
              value={formatCurrency(mrr)}
              label={`Total MRR · ${activeCount} paying`}
              delay={0}
            />
            <FeatureStatCard
              icon={Users}
              tone="tangerine"
              value={String(activeCount)}
              label={`Active subs · ${trials} on trial`}
              delay={0.05}
            />
            <FeatureStatCard
              icon={FlaskConical}
              tone="sunyellow"
              value={String(trials)}
              label="Active trials · pre-conversion"
              delay={0.1}
            />
            <FeatureStatCard
              icon={Ban}
              tone="charcoal"
              value={String(suspendedCount)}
              label="Suspended · no MRR counted"
              delay={0.15}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-1">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <RefreshCw className="h-5 w-5 text-[var(--gold-soft)]" />
                  MRR by Package
                </CardTitle>
              </CardHeader>
              <div className="space-y-4">
                {mrrByPackage.map((item, i) => {
                  const pct =
                    mrr > 0 ? Math.round((item.mrr / mrr) * 100) : 0;
                  return (
                    <motion.div
                      key={item.packageId}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.2 + i * 0.05 }}
                    >
                      <div className="mb-1.5 flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <Badge variant={planVariant(item.name)}>
                            {item.name}
                          </Badge>
                          <span className="text-[var(--text-faint)]">
                            {item.count} active
                          </span>
                        </div>
                        <span className="font-medium">
                          {formatCurrency(item.mrr)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                        <motion.div
                          className="h-full rounded-full gold-gradient"
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ delay: 0.3 + i * 0.05, duration: 0.5 }}
                        />
                      </div>
                      <p className="mt-1 text-right text-xs text-[var(--text-faint)]">
                        {pct}% of total MRR
                      </p>
                    </motion.div>
                  );
                })}
              </div>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>All Subscriptions</CardTitle>
              </CardHeader>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-left text-xs uppercase tracking-wider text-[var(--text-faint)]">
                      <th className="pb-3 pl-3 pr-4 font-medium">Tenant</th>
                      <th className="pb-3 pr-4 font-medium">Plan</th>
                      <th className="pb-3 pr-4 font-medium">Billing</th>
                      <th className="pb-3 pr-4 font-medium">Status</th>
                      <th className="pb-3 pr-4 font-medium">MRR</th>
                      <th className="pb-3 pr-4 font-medium">Trial End</th>
                      <th className="pb-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subscriptions.map((tenant, i) => (
                      <motion.tr
                        key={tenant.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.25 + i * 0.04 }}
                        className="border-b border-[var(--border)]/50 last:border-0"
                        style={{
                          boxShadow: `inset 3px 0 0 ${ROW_ACCENT[tenant.status] ?? "transparent"}`,
                        }}
                      >
                        <td className="py-3.5 pl-3 pr-4 font-medium">
                          {tenant.name}
                        </td>
                        <td className="py-3.5 pr-4">
                          <Badge variant={planVariant(tenant.plan)}>
                            {tenant.plan}
                          </Badge>
                        </td>
                        <td className="py-3.5 pr-4 capitalize text-[var(--text-muted)]">
                          {tenant.billing}
                        </td>
                        <td className="py-3.5 pr-4">
                          <StatusBadge status={tenant.status} />
                        </td>
                        <td className="py-3.5 pr-4 font-medium">
                          {tenant.mrr > 0
                            ? formatCurrency(tenant.mrr)
                            : "—"}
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
                          <div className="flex flex-wrap gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openChangePlan(tenant)}
                            >
                              Plan
                            </Button>
                            {tenant.status === "trial" && (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => handleConvert(tenant)}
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
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </div>
      </PageTransition>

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

      <ConfirmDialog
        open={!!suspendTarget}
        onOpenChange={(open) => !open && setSuspendTarget(null)}
        title="Suspend this subscription?"
        description={
          suspendTarget
            ? `${suspendTarget.name} will lose access immediately and its MRR will drop to zero. You can reactivate them any time.`
            : undefined
        }
        confirmLabel="Suspend"
        confirmVariant="danger"
        onConfirm={() => suspendTarget && handleSuspend(suspendTarget)}
      />
    </>
  );
}
