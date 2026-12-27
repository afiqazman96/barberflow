"use client";

import { useConfirm } from "@/hooks/use-confirm";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Building2,
  Scissors,
  Armchair,
  ListOrdered,
  CalendarDays,
  Crown,
  Bell,
  Save,
  Plus,
  Pencil,
  Trash2,
  QrCode,
  Percent,
  ToggleLeft,
  ToggleRight,
  Archive,
  ArchiveRestore,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { Topbar } from "@/components/layout/app-shell";
import { PageTransition } from "@/components/layout/page-transition";
import { BranchQrPanel } from "@/components/domain/branch-qr";
import { Button } from "@/components/ui/button";
import { Field, Input, Label, Select, Textarea } from "@/components/ui/input";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { OpenHoursField } from "@/components/domain/open-hours-field";
import { useAppStore } from "@/lib/store/app-store";
import {
  archiveBranch,
  createBranch,
  createChair,
  deleteChair,
  renameChair,
  restoreBranch,
  updateBranchDetails,
} from "@/lib/branches/actions";
import type { BranchDetail, ChairDetail } from "@/lib/branches/dto";
import { assignStaffChair } from "@/lib/staff/actions";
import type { StaffDirectoryEntry } from "@/lib/staff/dto";
import type { ActionResult } from "@/lib/auth/types";
import type { MembershipPlan, Service } from "@/lib/types";
import { formatCurrency, initials } from "@/lib/utils";
import { ImageUpload } from "@/components/ui/image-upload";

const TABS = [
  { id: "profile", label: "Business", icon: Building2 },
  { id: "branches", label: "Branches", icon: Building2 },
  { id: "services", label: "Services", icon: Scissors },
  { id: "tax", label: "Tax & Charges", icon: Percent },
  { id: "chairs", label: "Chairs", icon: Armchair },
  { id: "qr", label: "QR & Links", icon: QrCode },
  { id: "queue", label: "Queue Rules", icon: ListOrdered },
  { id: "booking", label: "Booking", icon: CalendarDays },
  { id: "membership", label: "Membership", icon: Crown },
  { id: "notifications", label: "Alerts", icon: Bell },
] as const;

type TabId = (typeof TABS)[number]["id"];

type BranchDraft = Pick<
  BranchDetail,
  "name" | "address" | "city" | "phone" | "openHours" | "chairs" | "status"
>;

type ServiceDraft = Pick<
  Service,
  "name" | "category" | "durationMins" | "price" | "membershipPrice" | "imageUrl"
>;

const emptyBranchForm = {
  name: "",
  address: "",
  city: "",
  phone: "",
  openHours: "10:00 – 22:00",
  chairs: 3,
};

const emptyServiceForm = {
  name: "",
  category: "Haircut",
  durationMins: 30,
  price: 45,
  membershipPrice: 38,
  imageUrl: undefined as string | undefined,
};

type PlanForm = {
  name: string;
  tier: MembershipPlan["tier"];
  price: number;
  discountPercent: number;
  benefits: string;
  members: number;
};

const emptyPlanForm: PlanForm = {
  name: "",
  tier: "silver",
  price: 49,
  discountPercent: 10,
  benefits: "",
  members: 0,
};

export function OwnerSettingsScreen({
  branches,
  chairs,
  directory,
}: {
  branches: BranchDetail[];
  chairs: ChairDetail[];
  directory: StaffDirectoryEntry[];
}) {
  const confirm = useConfirm();
  const [activeTab, setActiveTab] = useState<TabId>("profile");

  // The header search's service results land here; `?tab=` picks the tab.
  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get("tab") as TabId | null;
    if (tab && TABS.some((t) => t.id === tab)) setActiveTab(tab);
  }, []);

  const tabsNavRef = useRef<HTMLElement>(null);
  const [tabsCanScrollLeft, setTabsCanScrollLeft] = useState(false);
  const [tabsCanScrollRight, setTabsCanScrollRight] = useState(false);

  useEffect(() => {
    const el = tabsNavRef.current;
    if (!el) return;
    function update() {
      if (!el) return;
      setTabsCanScrollLeft(el.scrollLeft > 4);
      setTabsCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    }
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  function scrollTabsBy(direction: 1 | -1) {
    tabsNavRef.current?.scrollBy({ left: direction * 180, behavior: "smooth" });
  }

  const storeServices = useAppStore((s) => s.services);
  const updateBranch = useAppStore((s) => s.updateBranch);
  const assignChair = useAppStore((s) => s.assignChair);
  const updateChair = useAppStore((s) => s.updateChair);
  const removeChair = useAppStore((s) => s.removeChair);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const addService = useAppStore((s) => s.addService);
  const updateService = useAppStore((s) => s.updateService);
  const deleteService = useAppStore((s) => s.deleteService);
  const membershipPlans = useAppStore((s) => s.membershipPlans);
  const addMembershipPlan = useAppStore((s) => s.addMembershipPlan);
  const updateMembershipPlan = useAppStore((s) => s.updateMembershipPlan);
  const deleteMembershipPlan = useAppStore((s) => s.deleteMembershipPlan);
  const businessProfile = useAppStore((s) => s.businessProfile);
  const updateBusinessProfile = useAppStore((s) => s.updateBusinessProfile);
  const taxConfig = useAppStore((s) => s.taxConfig);
  const updateTaxConfig = useAppStore((s) => s.updateTaxConfig);

  // Edits only, like `ruleEdits` below: the profile arrives from the database
  // after mount. A removed logo is a key set to `undefined`, which still wins.
  const [profileEdits, setProfileEdits] = useState<Partial<typeof businessProfile>>({});
  const profile = { ...businessProfile, ...profileEdits };
  const setProfile = (next: typeof businessProfile) =>
    setProfileEdits(
      Object.fromEntries(
        (Object.keys(next) as (keyof typeof businessProfile)[])
          .filter((k) => next[k] !== businessProfile[k])
          .map((k) => [k, next[k]]),
      ),
    );

  // Edits only; the rest follows the store as it fills from the database
  // (the same reason as `ruleEdits` below).
  const [taxEdits, setTaxEdits] = useState<Partial<typeof taxConfig>>({});
  const tax = { ...taxConfig, ...taxEdits };
  const setTax = (next: typeof taxConfig) =>
    setTaxEdits(
      Object.fromEntries(
        (Object.keys(next) as (keyof typeof taxConfig)[])
          .filter((k) => next[k] !== taxConfig[k])
          .map((k) => [k, next[k]]),
      ),
    );

  const [branchDrafts, setBranchDrafts] = useState<Record<string, BranchDraft>>(
    {},
  );
  const [serviceDrafts, setServiceDrafts] = useState<
    Record<string, ServiceDraft>
  >({});

  const [addBranchOpen, setAddBranchOpen] = useState(false);
  const [newBranchForm, setNewBranchForm] = useState(emptyBranchForm);
  const [showArchivedBranches, setShowArchivedBranches] = useState(false);

  const [addServiceOpen, setAddServiceOpen] = useState(false);
  const [newServiceForm, setNewServiceForm] = useState(emptyServiceForm);

  const [addChairOpen, setAddChairOpen] = useState(false);
  const [editingChairId, setEditingChairId] = useState<string | null>(null);
  // Both branch pickers fall back to the first branch until the owner picks
  // one. Derived rather than synced through an effect: an effect would need a
  // second render to settle, and it would fight the owner every time the
  // branch list came back from the server after a write.
  const [pickedChairBranchId, setChairBranchId] = useState("");
  const [chairLabel, setChairLabel] = useState("");
  const [pickedChairFilterBranchId, setChairFilterBranchId] = useState("");

  // An archived branch can't take new chairs, a QR code nobody can scan, or
  // be archived a second time — every picker below works off the active set.
  const activeBranches = useMemo(
    () => branches.filter((b) => !b.archived),
    [branches],
  );
  const archivedBranches = useMemo(
    () => branches.filter((b) => b.archived),
    [branches],
  );
  const firstBranchId = activeBranches[0]?.id ?? "";
  const chairBranchId = pickedChairBranchId || firstBranchId;
  const chairFilterBranchId = pickedChairFilterBranchId || firstBranchId;

  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planForm, setPlanForm] = useState<PlanForm>(emptyPlanForm);

  const opsRules = useAppStore((s) => s.opsRules);
  const updateOpsRules = useAppStore((s) => s.updateOpsRules);
  // Only the fields the owner has typed into; the rest follow the store, which
  // fills from the database after mount. A full copy taken at mount would show
  // the defaults — and saving one section would write them back over the other.
  const [ruleEdits, setRuleEdits] = useState<Partial<typeof opsRules>>({});
  const rules = { ...opsRules, ...ruleEdits };
  const setRules = (next: typeof opsRules) =>
    setRuleEdits(
      Object.fromEntries(
        (Object.keys(next) as (keyof typeof opsRules)[])
          .filter((k) => next[k] !== opsRules[k])
          .map((k) => [k, next[k]]),
      ),
    );

  function getBranchDraft(branch: BranchDetail): BranchDraft {
    return (
      branchDrafts[branch.id] ?? {
        name: branch.name,
        address: branch.address,
        city: branch.city,
        phone: branch.phone,
        openHours: branch.openHours,
        chairs: branch.chairs,
        status: branch.status,
      }
    );
  }

  function patchBranchDraft(id: string, patch: Partial<BranchDraft>) {
    setBranchDrafts((prev) => {
      const branch = branches.find((b) => b.id === id);
      if (!branch) return prev;
      const base = prev[id] ?? getBranchDraft(branch);
      return { ...prev, [id]: { ...base, ...patch } };
    });
  }

  function getServiceDraft(service: Service): ServiceDraft {
    return (
      serviceDrafts[service.id] ?? {
        name: service.name,
        category: service.category,
        durationMins: service.durationMins,
        price: service.price,
        membershipPrice: service.membershipPrice,
        imageUrl: service.imageUrl,
      }
    );
  }

  function patchServiceDraft(id: string, patch: Partial<ServiceDraft>) {
    setServiceDrafts((prev) => {
      const service = storeServices.find((s) => s.id === id);
      if (!service) return prev;
      const base = prev[id] ?? getServiceDraft(service);
      return { ...prev, [id]: { ...base, ...patch } };
    });
  }

  const filteredChairs = useMemo(
    () =>
      chairFilterBranchId
        ? chairs.filter((c) => c.branchId === chairFilterBranchId)
        : chairs,
    [chairs, chairFilterBranchId],
  );

  // A barber's home branch is fixed, so they're only ever a candidate there.
  // An owner has no home branch — they're a candidate at every branch until
  // they take a chair, after which (like a barber) they're only a candidate
  // where that chair already is. This is the one place an owner opts into
  // acting as a barber at all: picking them here for a chair is what sets
  // `chairId`, via the same `assignStaffChair` a barber's own pick uses.
  const branchBarbers = useMemo(
    () =>
      directory.filter((s) => {
        if (!s.active) return false;
        if (s.role === "barber") return s.branchId === chairFilterBranchId;
        if (s.role !== "owner") return false;
        if (!s.chairId) return true;
        const ownChair = chairs.find((c) => c.id === s.chairId);
        return ownChair?.branchId === chairFilterBranchId;
      }),
    [directory, chairFilterBranchId, chairs],
  );

  function handleSaveRules(section: string, keys: (keyof typeof rules)[]) {
    for (const k of keys) {
      if (!Number.isFinite(rules[k]) || rules[k] <= 0) {
        toast.error("Enter a number above zero", { description: section });
        return;
      }
    }
    updateOpsRules(rules);
    toast.success("Settings saved", {
      description: `${section} updated — customers see it straight away`,
    });
  }

  function handleSaveProfile() {
    updateBusinessProfile({
      name: profile.name.trim() || "My Business",
      phone: profile.phone,
      email: profile.email,
      address: profile.address,
      taxId: profile.taxId,
      logoUrl: profile.logoUrl,
    });
    toast.success("Settings saved", {
      description: "Business profile updated successfully",
    });
  }

  function handleSaveTax() {
    updateTaxConfig({
      ...tax,
      serviceChargeRate: Math.max(0, Math.min(100, tax.serviceChargeRate || 0)),
      sstRate: Math.max(0, Math.min(100, tax.sstRate || 0)),
      sstRegNo: tax.sstRegNo.trim(),
    });
    toast.success("Settings saved", {
      description: "Tax & charges updated successfully",
    });
  }

  /**
   * Runs a server action with this screen's shared failure handling: a
   * rejected write says why, an unreachable server says so, and either way the
   * caller gets null and leaves the store untouched.
   */
  async function runAction<T>(
    call: () => Promise<ActionResult<T>>,
    copy: { failed: string; offline: string },
  ): Promise<ActionResult<T> | null> {
    setIsSubmitting(true);
    try {
      const result = await call();
      if (!result.ok) {
        toast.error(copy.failed, { description: result.error });
      }
      return result;
    } catch {
      toast.error("Could not reach the server", { description: copy.offline });
      return null;
    } finally {
      setIsSubmitting(false);
    }
  }

  /**
   * Saves every branch the owner edited. Next.js dispatches Server Actions one
   * at a time per client, so these are awaited in sequence rather than raced
   * through `Promise.all`; a branch that fails keeps its draft so the owner can
   * see what did not save and try again.
   */
  async function handleSaveBranches() {
    const edited = branches.filter((b) => branchDrafts[b.id]);
    if (edited.length === 0) {
      toast.success("Branches saved");
      return;
    }

    const failed: string[] = [];
    for (const branch of edited) {
      const draft = branchDrafts[branch.id];
      const result = await runAction(
        () => updateBranchDetails(branch.id, draft),
        {
          failed: `Could not save ${branch.name}`,
          offline: "Branches were not saved — check your connection and try again.",
        },
      );
      if (result?.ok) {
        updateBranch(branch.id, draft);
      } else {
        failed.push(branch.id);
      }
    }

    setBranchDrafts((prev) =>
      Object.fromEntries(failed.map((id) => [id, prev[id]])),
    );
    if (failed.length === 0) {
      toast.success("Branches saved");
    }
  }

  async function handleAddBranch(e: React.FormEvent) {
    e.preventDefault();
    if (!newBranchForm.name.trim()) {
      toast.error("Branch name is required");
      return;
    }

    const input = {
      name: newBranchForm.name.trim(),
      address: newBranchForm.address.trim(),
      city: newBranchForm.city.trim(),
      phone: newBranchForm.phone.trim(),
      openHours: newBranchForm.openHours,
      status: "open" as const,
    };

    const result = await runAction(
      () => createBranch({ ...input, chairs: newBranchForm.chairs }),
      {
        failed: "Could not add the branch",
        offline: "Branch was not added — check your connection and try again.",
      },
    );
    if (!result?.ok) return;

    // Not mirrored into the store: `addBranch` mints its own client-side id,
    // and a branch carrying a different id from the one the database just
    // assigned is worse than one the store has not heard of. This screen reads
    // branches from the database, so it shows the new one on revalidation.
    toast.success("Branch added", { description: input.name });
    setAddBranchOpen(false);
    setNewBranchForm(emptyBranchForm);
  }

  function handleArchiveBranch(branch: BranchDetail) {
    confirm.ask({
      title: `Archive ${branch.name}?`,
      description:
        "It disappears from the switcher, POS and booking, and any QR code for it stops working. Past sales and bookings stay on record, and you can restore it later.",
      confirmLabel: "Archive branch",
      run: async () => {
        const result = await runAction(() => archiveBranch(branch.id), {
          failed: `Could not archive ${branch.name}`,
          offline: "Branch was not archived — check your connection and try again.",
        });
        if (!result?.ok) return;
        forgetBranchDraft(branch.id);
        toast.success("Branch archived", { description: branch.name });
      },
    });
  }

  async function handleRestoreBranch(branch: BranchDetail) {
    const result = await runAction(() => restoreBranch(branch.id), {
      failed: `Could not restore ${branch.name}`,
      offline: "Branch was not restored — check your connection and try again.",
    });
    if (!result?.ok) return;
    toast.success("Branch restored", { description: branch.name });
  }

  function handleSaveServices() {
    storeServices.forEach((service) => {
      const draft = serviceDrafts[service.id];
      if (draft) updateService(service.id, draft);
    });
    setServiceDrafts({});
    toast.success("Services saved");
  }

  function handleAddService(e: React.FormEvent) {
    e.preventDefault();
    if (!newServiceForm.name.trim()) {
      toast.error("Service name is required");
      return;
    }
    const created = addService({
      name: newServiceForm.name.trim(),
      category: newServiceForm.category.trim(),
      durationMins: newServiceForm.durationMins,
      price: newServiceForm.price,
      membershipPrice: newServiceForm.membershipPrice,
      imageUrl: newServiceForm.imageUrl,
      popular: false,
    });
    toast.success("Service added", { description: created.name });
    setAddServiceOpen(false);
    setNewServiceForm(emptyServiceForm);
  }

  function handleDeleteService(service: Service) {
    confirm.ask({
      title: `Remove ${service.name}?`,
      description: "Past sales and bookings keep their history, but it can no longer be sold.",
      confirmLabel: "Remove service",
      run: () => {
        deleteService(service.id);
        toast.success("Service removed", { description: service.name });
      },
    });
  }

  function openAddPlan() {
    setEditingPlanId(null);
    setPlanForm(emptyPlanForm);
    setPlanModalOpen(true);
  }

  function openEditPlan(plan: MembershipPlan) {
    setEditingPlanId(plan.id);
    setPlanForm({
      name: plan.name,
      tier: plan.tier,
      price: plan.price,
      discountPercent: plan.discountPercent,
      benefits: plan.benefits.join("\n"),
      members: plan.members,
    });
    setPlanModalOpen(true);
  }

  function handleSubmitPlan(e: React.FormEvent) {
    e.preventDefault();
    if (!planForm.name.trim()) {
      toast.error("Plan name is required");
      return;
    }
    const payload = {
      name: planForm.name.trim(),
      tier: planForm.tier,
      price: Number(planForm.price) || 0,
      discountPercent: Number(planForm.discountPercent) || 0,
      benefits: planForm.benefits
        .split("\n")
        .map((b) => b.trim())
        .filter(Boolean),
      members: Number(planForm.members) || 0,
    };
    if (editingPlanId) {
      updateMembershipPlan(editingPlanId, payload);
      toast.success("Plan updated", { description: payload.name });
    } else {
      addMembershipPlan(payload);
      toast.success("Plan added", { description: payload.name });
    }
    setPlanModalOpen(false);
  }

  function handleDeletePlan(plan: MembershipPlan) {
    confirm.ask({
      title: `Remove the ${plan.name} plan?`,
      description: "Existing members keep their tier, but the plan can no longer be sold.",
      confirmLabel: "Remove plan",
      run: () => {
        deleteMembershipPlan(plan.id);
        toast.success("Plan removed", { description: plan.name });
      },
    });
  }

  /**
   * Adding or removing a chair changes a branch's chair count, and an unsaved
   * branch draft still holds the old one — saving it afterwards would quietly
   * re-create the station the owner just removed. Drop the draft so the
   * editor re-reads the real count.
   */
  function forgetBranchDraft(branchId: string) {
    setBranchDrafts((prev) => {
      if (!prev[branchId]) return prev;
      return Object.fromEntries(
        Object.entries(prev).filter(([id]) => id !== branchId),
      );
    });
  }

  function openAddChair() {
    setEditingChairId(null);
    setChairLabel("");
    setAddChairOpen(true);
  }

  function openRenameChair(chair: ChairDetail) {
    setEditingChairId(chair.id);
    setChairLabel(chair.label);
    setAddChairOpen(true);
  }

  function closeChairModal() {
    setAddChairOpen(false);
    setEditingChairId(null);
    setChairLabel("");
  }

  /** One form for both, the way the membership modal handles add and edit. */
  async function handleSubmitChair(e: React.FormEvent) {
    e.preventDefault();

    if (editingChairId) {
      if (!chairLabel.trim()) {
        toast.error("Chair name is required");
        return;
      }
      const renamed = await runAction(
        () => renameChair(editingChairId, chairLabel),
        {
          failed: "Could not rename the chair",
          offline: "Chair was not renamed — check your connection and try again.",
        },
      );
      if (!renamed?.ok) return;

      updateChair(editingChairId, { label: chairLabel.trim() });
      toast.success("Chair renamed", { description: chairLabel.trim() });
      closeChairModal();
      return;
    }

    if (!chairBranchId) {
      toast.error("Select a branch");
      return;
    }

    const result = await runAction(
      () => createChair(chairBranchId, chairLabel),
      {
        failed: "Could not add the chair",
        offline: "Chair was not added — check your connection and try again.",
      },
    );
    if (!result?.ok) return;

    forgetBranchDraft(chairBranchId);
    toast.success("Chair added", { description: result.data.label });
    closeChairModal();
  }

  function handleDeleteChair(chair: ChairDetail) {
    confirm.ask({
      title: `Remove ${chair.label}?`,
      description:
        "Past queue tickets keep their history, but the station is gone from this branch.",
      confirmLabel: "Remove chair",
      run: async () => {
        const result = await runAction(() => deleteChair(chair.id), {
          failed: "Could not remove the chair",
          offline: "Chair was not removed — check your connection and try again.",
        });
        if (!result?.ok) return;
        removeChair(chair.id);
        forgetBranchDraft(chair.branchId);
        toast.success("Chair removed", { description: chair.label });
      },
    });
  }

  /**
   * Seat or unseat somebody from the chair's side of the relation.
   *
   * `assignStaffChair` is staff-first, so clearing a chair means clearing
   * whoever is currently in it rather than naming the chair — and picking a
   * new barber for an occupied chair moves the previous one off it, which is
   * what this select has always done.
   */
  async function handleAssignChair(chair: ChairDetail, staffId: string) {
    const occupant = chair.staffId;
    if (staffId === (occupant ?? "")) return;

    const target = staffId || occupant;
    if (!target) return;

    const result = await runAction(
      () => assignStaffChair(target, staffId ? chair.id : null),
      {
        failed: "Could not update the chair",
        offline: "Chair was not updated — check your connection and try again.",
      },
    );
    if (!result?.ok) return;

    assignChair(chair.id, staffId || null);
    const name = directory.find((s) => s.id === target)?.name;
    toast.success(staffId ? "Chair assigned" : "Chair cleared", {
      description: staffId ? `${chair.label} → ${name}` : chair.label,
    });
  }

  return (
    <>
      {confirm.node}
      <Topbar title="Settings" />
      <PageTransition>
        <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
          <div className="relative -mx-4 md:-mx-6">
            <nav
              ref={tabsNavRef}
              className="flex gap-1.5 overflow-x-auto border-b border-[var(--border)] px-4 pb-2.5 md:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition ${
                      active
                        ? "bg-[var(--gold)] text-[var(--on-gold)]"
                        : "text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>
            {tabsCanScrollLeft && (
              <div className="pointer-events-none absolute top-0 bottom-2.5 left-4 flex w-10 items-center bg-gradient-to-r from-[var(--bg)] to-transparent md:left-6">
                <button
                  type="button"
                  aria-label="Scroll tabs left"
                  onClick={() => scrollTabsBy(-1)}
                  className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            )}
            {tabsCanScrollRight && (
              <div className="pointer-events-none absolute top-0 bottom-2.5 right-0 flex w-10 items-center justify-end bg-gradient-to-l from-[var(--bg)] to-transparent">
                <button
                  type="button"
                  aria-label="Scroll tabs right"
                  onClick={() => scrollTabsBy(1)}
                  className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          <div className="min-w-0">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
            >
                  {activeTab === "profile" && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Business Profile</CardTitle>
                      </CardHeader>
                      <div className="mb-6">
                        <ImageUpload
                          label="Company Logo"
                          hint="Shown in sidebar & menus · PNG/JPG/WebP · max ~700KB"
                          value={profile.logoUrl}
                          onChange={(logoUrl) =>
                            setProfile({ ...profile, logoUrl })
                          }
                          previewClassName="h-28 w-28"
                        />
                      </div>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <Label htmlFor="set-business-name">Business Name</Label>
                          <Input
                            id="set-business-name"
                            value={profile.name}
                            onChange={(e) =>
                              setProfile({ ...profile, name: e.target.value })
                            }
                          />
                        </div>
                        <div>
                          <Label htmlFor="set-tax-ssm-id">Tax / SSM ID</Label>
                          <Input
                            id="set-tax-ssm-id"
                            value={profile.taxId}
                            onChange={(e) =>
                              setProfile({ ...profile, taxId: e.target.value })
                            }
                          />
                        </div>
                        <div>
                          <Label htmlFor="set-phone">Phone</Label>
                          <Input
                            id="set-phone"
                            inputMode="tel"
                            value={profile.phone}
                            onChange={(e) =>
                              setProfile({ ...profile, phone: e.target.value })
                            }
                          />
                        </div>
                        <div>
                          <Label htmlFor="set-email">Email</Label>
                          <Input
                            id="set-email"
                            type="email"
                            value={profile.email}
                            onChange={(e) =>
                              setProfile({ ...profile, email: e.target.value })
                            }
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <Label htmlFor="set-address">Address</Label>
                          <Textarea
                            id="set-address"
                            value={profile.address}
                            onChange={(e) =>
                              setProfile({ ...profile, address: e.target.value })
                            }
                          />
                        </div>
                      </div>
                      <Button className="mt-6" onClick={handleSaveProfile}>
                        <Save className="h-4 w-4" />
                        Save Profile
                      </Button>
                    </Card>
                  )}

                  {activeTab === "tax" && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Tax &amp; Service Charge</CardTitle>
                      </CardHeader>
                      <p className="mb-5 text-sm text-[var(--text-muted)]">
                        Off by default. Switch on only what your business is
                        registered to charge — the POS then adds it to every
                        bill and prints it on the receipt.
                      </p>

                      <div className="space-y-4">
                        <div className="rounded-xl border border-[var(--border)] p-4">
                          <button
                            type="button"
                            onClick={() =>
                              setTax({
                                ...tax,
                                serviceChargeEnabled:
                                  !tax.serviceChargeEnabled,
                              })
                            }
                            className="flex w-full items-center justify-between gap-3 text-left"
                          >
                            <span>
                              <span className="block font-medium">
                                Service charge
                              </span>
                              <span className="block text-xs text-[var(--text-faint)]">
                                A flat percentage added to the bill
                              </span>
                            </span>
                            {tax.serviceChargeEnabled ? (
                              <ToggleRight className="h-8 w-8 shrink-0 text-[var(--gold-soft)]" />
                            ) : (
                              <ToggleLeft className="h-8 w-8 shrink-0 text-[var(--text-faint)]" />
                            )}
                          </button>
                          {tax.serviceChargeEnabled && (
                            <div className="mt-3 max-w-[180px]">
                              <Label htmlFor="set-rate">Rate (%)</Label>
                              <Input
                                id="set-rate"
                                type="number"
                                min={0}
                                max={100}
                                step={0.5}
                                value={tax.serviceChargeRate || ""}
                                onChange={(e) =>
                                  setTax({
                                    ...tax,
                                    serviceChargeRate:
                                      Number(e.target.value) || 0,
                                  })
                                }
                              />
                            </div>
                          )}
                        </div>

                        <div className="rounded-xl border border-[var(--border)] p-4">
                          <button
                            type="button"
                            onClick={() =>
                              setTax({ ...tax, sstEnabled: !tax.sstEnabled })
                            }
                            className="flex w-full items-center justify-between gap-3 text-left"
                          >
                            <span>
                              <span className="block font-medium">
                                SST / service tax
                              </span>
                              <span className="block text-xs text-[var(--text-faint)]">
                                Charged on the bill and the service charge
                              </span>
                            </span>
                            {tax.sstEnabled ? (
                              <ToggleRight className="h-8 w-8 shrink-0 text-[var(--gold-soft)]" />
                            ) : (
                              <ToggleLeft className="h-8 w-8 shrink-0 text-[var(--text-faint)]" />
                            )}
                          </button>
                          {tax.sstEnabled && (
                            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <div>
                                <Label htmlFor="set-rate-2">Rate (%)</Label>
                                <Input
                                  id="set-rate-2"
                                  type="number"
                                  min={0}
                                  max={100}
                                  step={0.5}
                                  value={tax.sstRate || ""}
                                  onChange={(e) =>
                                    setTax({
                                      ...tax,
                                      sstRate: Number(e.target.value) || 0,
                                    })
                                  }
                                />
                              </div>
                              <div>
                                <Label htmlFor="set-sst-registration-no">SST registration no.</Label>
                                <Input
                                  id="set-sst-registration-no"
                                  value={tax.sstRegNo}
                                  placeholder="W24-1234-56789012"
                                  onChange={(e) =>
                                    setTax({
                                      ...tax,
                                      sstRegNo: e.target.value,
                                    })
                                  }
                                />
                              </div>
                            </div>
                          )}
                        </div>

                        {(tax.serviceChargeEnabled || tax.sstEnabled) && (
                          <div>
                            <Label htmlFor="set-apply-charges-to">Apply charges to</Label>
                            <Select
                              id="set-apply-charges-to"
                              value={tax.applyTo}
                              onChange={(e) =>
                                setTax({
                                  ...tax,
                                  applyTo: e.target
                                    .value as typeof tax.applyTo,
                                })
                              }
                            >
                              <option value="services">
                                Services only (retail products excluded)
                              </option>
                              <option value="all">
                                Everything (services + products)
                              </option>
                            </Select>
                            <p className="mt-1.5 text-xs text-[var(--text-faint)]">
                              Retail products already carry sales tax, so most
                              salons charge on services only.
                            </p>
                          </div>
                        )}
                      </div>

                      <Button className="mt-6" onClick={handleSaveTax}>
                        <Save className="h-4 w-4" />
                        Save Tax &amp; Charges
                      </Button>
                    </Card>
                  )}

                  {activeTab === "branches" && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-end gap-2">
                        {archivedBranches.length > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setShowArchivedBranches((v) => !v)}
                          >
                            {showArchivedBranches ? "Hide" : "Show"} archived (
                            {archivedBranches.length})
                          </Button>
                        )}
                        <Button size="sm" onClick={() => setAddBranchOpen(true)}>
                          <Plus className="h-4 w-4" />
                          Add Branch
                        </Button>
                      </div>
                      {showArchivedBranches && archivedBranches.length > 0 && (
                        <div className="space-y-2">
                          {archivedBranches.map((branch) => (
                            <Card
                              key={branch.id}
                              className="flex items-center justify-between gap-3 p-4"
                            >
                              <div>
                                <p className="font-medium text-[var(--text-muted)]">
                                  {branch.name}
                                </p>
                                <p className="text-xs text-[var(--text-faint)]">
                                  Archived
                                </p>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                loading={isSubmitting}
                                onClick={() => handleRestoreBranch(branch)}
                              >
                                <ArchiveRestore className="h-4 w-4" />
                                Restore
                              </Button>
                            </Card>
                          ))}
                        </div>
                      )}
                      {activeBranches.map((branch) => {
                        const draft = getBranchDraft(branch);
                        return (
                          <Card key={branch.id}>
                            <div className="space-y-3">
                              <div className="flex items-start gap-3">
                                <Field label="Branch name" className="flex-1">
                                  <Input
                                    value={draft.name}
                                    onChange={(e) =>
                                      patchBranchDraft(branch.id, {
                                        name: e.target.value,
                                      })
                                    }
                                    className="font-display font-semibold"
                                  />
                                </Field>
                                <Field label="Shop status" className="w-32 shrink-0">
                                  <Select
                                    value={draft.status}
                                    onChange={(e) =>
                                      patchBranchDraft(branch.id, {
                                        status: e.target
                                          .value as BranchDetail["status"],
                                      })
                                    }
                                  >
                                    <option value="open">Open</option>
                                    <option value="busy">Busy</option>
                                    <option value="closed">Closed</option>
                                  </Select>
                                </Field>
                              </div>
                              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <Field label="Address">
                                  <Input
                                    value={draft.address}
                                    onChange={(e) =>
                                      patchBranchDraft(branch.id, {
                                        address: e.target.value,
                                      })
                                    }
                                  />
                                </Field>
                                <Field label="City">
                                  <Input
                                    value={draft.city}
                                    onChange={(e) =>
                                      patchBranchDraft(branch.id, {
                                        city: e.target.value,
                                      })
                                    }
                                  />
                                </Field>
                              </div>
                              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <Field label="Phone">
                                  <Input
                                    inputMode="tel"
                                    value={draft.phone}
                                    onChange={(e) =>
                                      patchBranchDraft(branch.id, {
                                        phone: e.target.value,
                                      })
                                    }
                                  />
                                </Field>
                                <div>
                                  <Label>Opening hours</Label>
                                  <OpenHoursField
                                    value={draft.openHours}
                                    onChange={(openHours) =>
                                      patchBranchDraft(branch.id, { openHours })
                                    }
                                  />
                                </div>
                                <Field label="Number of chairs" hint="Type a higher number to add chairs. Remove one in the Chairs tab.">
                                  <Input
                                    type="number"
                                    value={draft.chairs}
                                    onChange={(e) =>
                                      patchBranchDraft(branch.id, {
                                        chairs: Number(e.target.value),
                                      })
                                    }
                                  />
                                </Field>
                              </div>
                              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-muted)]/50 p-3">
                                <BranchQrPanel branch={branch} compact />
                              </div>
                              <div className="flex justify-end">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={activeBranches.length <= 1}
                                  loading={isSubmitting}
                                  title={
                                    activeBranches.length <= 1
                                      ? "A shop needs at least one branch"
                                      : undefined
                                  }
                                  onClick={() => handleArchiveBranch(branch)}
                                >
                                  <Archive className="h-4 w-4" />
                                  Archive branch
                                </Button>
                              </div>
                            </div>
                          </Card>
                        );
                      })}
                      <Button onClick={handleSaveBranches} loading={isSubmitting}>
                        <Save className="h-4 w-4" />
                        Save Branches
                      </Button>
                    </div>
                  )}

                  {activeTab === "services" && (
                    <div className="space-y-3">
                      <div className="flex justify-end">
                        <Button size="sm" onClick={() => setAddServiceOpen(true)}>
                          <Plus className="h-4 w-4" />
                          Add Service
                        </Button>
                      </div>
                      {storeServices.map((svc) => {
                        const draft = getServiceDraft(svc);
                        return (
                          <Card key={svc.id} className="p-4">
                            <div className="mb-4 flex items-start justify-between gap-3">
                              <ImageUpload
                                label="Service image"
                                value={draft.imageUrl}
                                onChange={(imageUrl) =>
                                  patchServiceDraft(svc.id, { imageUrl })
                                }
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Remove ${svc.name}`}
                                onClick={() => handleDeleteService(svc)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                              <Field label="Service name" className="col-span-2 lg:col-span-1">
                                <Input
                                  value={draft.name}
                                  onChange={(e) =>
                                    patchServiceDraft(svc.id, {
                                      name: e.target.value,
                                    })
                                  }
                                />
                              </Field>
                              <Field label="Category">
                                <Input
                                  value={draft.category}
                                  onChange={(e) =>
                                    patchServiceDraft(svc.id, {
                                      category: e.target.value,
                                    })
                                  }
                                />
                              </Field>
                              <Field label="Price (RM)">
                                <Input
                                  type="number"
                                  value={draft.price}
                                  onChange={(e) =>
                                    patchServiceDraft(svc.id, {
                                      price: Number(e.target.value),
                                    })
                                  }
                                />
                              </Field>
                              <Field label="Member price (RM)">
                                <Input
                                  type="number"
                                  value={draft.membershipPrice}
                                  onChange={(e) =>
                                    patchServiceDraft(svc.id, {
                                      membershipPrice: Number(e.target.value),
                                    })
                                  }
                                />
                              </Field>
                              <Field label="Duration (minutes)">
                                <Input
                                  type="number"
                                  value={draft.durationMins}
                                  placeholder="Duration (min)"
                                  onChange={(e) =>
                                    patchServiceDraft(svc.id, {
                                      durationMins: Number(e.target.value),
                                    })
                                  }
                                />
                              </Field>
                            </div>
                            {svc.popular && (
                              <Badge variant="gold" className="mt-2">
                                Popular
                              </Badge>
                            )}
                          </Card>
                        );
                      })}
                      <Button onClick={handleSaveServices}>
                        <Save className="h-4 w-4" />
                        Save Services
                      </Button>
                    </div>
                  )}

                  {activeTab === "chairs" && (
                    <Card>
                      <CardHeader>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <CardTitle>Chair Configuration</CardTitle>
                          <div className="flex flex-wrap items-center gap-2">
                            <Select
                              aria-label="Branch"
                              value={chairFilterBranchId}
                              onChange={(e) =>
                                setChairFilterBranchId(e.target.value)
                              }
                              className="w-48"
                            >
                              {activeBranches.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.name}
                                </option>
                              ))}
                            </Select>
                            <Button size="sm" onClick={openAddChair}>
                              <Plus className="h-4 w-4" />
                              Add Chair
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <div className="space-y-3">
                        {filteredChairs.length === 0 && (
                          <EmptyState
                            icon={Armchair}
                            title="No chairs for this branch yet"
                            description="Add one so a barber has a station to be assigned to."
                            className="py-6"
                          />
                        )}
                        {filteredChairs.map((chair) => {
                          const assigned = directory.find(
                            (s) => s.id === chair.staffId,
                          );
                          return (
                            <div
                              key={chair.id}
                              className={`rounded-2xl border-l-4 bg-[var(--bg-muted)] px-4 py-3 ${
                                assigned
                                  ? "border-l-[var(--success)]"
                                  : "border-l-[var(--border)]"
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                  <p className="font-medium">{chair.label}</p>
                                  <p className="text-xs text-[var(--text-faint)]">
                                    Station #{chair.number}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  {assigned ? (
                                    <div className="flex items-center gap-2">
                                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--gold)]/15 text-xs font-semibold text-[var(--gold-soft)]">
                                        {initials(assigned.name)}
                                      </div>
                                      <span className="text-sm">{assigned.name}</span>
                                    </div>
                                  ) : (
                                    <Badge variant="default">Unassigned</Badge>
                                  )}
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    aria-label={`Rename ${chair.label}`}
                                    disabled={isSubmitting}
                                    onClick={() => openRenameChair(chair)}
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    aria-label={`Remove ${chair.label}`}
                                    disabled={isSubmitting}
                                    onClick={() => handleDeleteChair(chair)}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </div>
                              <div className="mt-3">
                                <Label className="text-xs">Assign staff</Label>
                                <Select
                                  value={chair.staffId ?? ""}
                                  disabled={isSubmitting}
                                  onChange={(e) =>
                                    handleAssignChair(chair, e.target.value)
                                  }
                                >
                                  <option value="">Unassigned</option>
                                  {branchBarbers.map((b) => (
                                    <option key={b.id} value={b.id}>
                                      {b.specialty
                                        ? `${b.name} · ${b.specialty}`
                                        : b.name}
                                    </option>
                                  ))}
                                </Select>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </Card>
                  )}

                  {activeTab === "qr" && (
                    <div className="space-y-4">
                      <Card className="border-[var(--gold)]/20 bg-[var(--gold)]/5 p-4">
                        <p className="text-sm text-[var(--text-muted)]">
                          Customers scan a branch QR code to open{" "}
                          <span className="font-medium text-[var(--gold-soft)]">
                            /join/[branchId]
                          </span>{" "}
                          and submit the walk-in queue form. Cashiers can also
                          register walk-ins manually from Queue → Walk-in.
                        </p>
                      </Card>
                      {activeBranches.map((branch) => (
                        <BranchQrPanel key={branch.id} branch={branch} />
                      ))}
                    </div>
                  )}

                  {activeTab === "queue" && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Queue Rules</CardTitle>
                      </CardHeader>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <Label htmlFor="set-grace-period-minutes">Grace Period (minutes)</Label>
                          <Input
                            id="set-grace-period-minutes"
                            type="number"
                            min={1}
                            value={rules.gracePeriodMins}
                            onChange={(e) =>
                              setRules({ ...rules, gracePeriodMins: Number(e.target.value) })
                            }
                          />
                          <p className="mt-1 text-xs text-[var(--text-faint)]">Shown on bookings and QR pages; how late a booked customer can arrive.</p>
                        </div>
                        <div>
                          <Label htmlFor="set-long-wait-alert-minutes">Long Wait Alert (minutes)</Label>
                          <Input
                            id="set-long-wait-alert-minutes"
                            type="number"
                            min={1}
                            value={rules.maxWaitMins}
                            onChange={(e) =>
                              setRules({ ...rules, maxWaitMins: Number(e.target.value) })
                            }
                          />
                          <p className="mt-1 text-xs text-[var(--text-faint)]">The counter&apos;s queue screen flags anyone waiting longer than this, and customers see a long-wait notice when they join.</p>
                        </div>
                      </div>
                      <Button
                        className="mt-6"
                        onClick={() =>
                          handleSaveRules("Queue rules", ["gracePeriodMins", "maxWaitMins"])
                        }
                      >
                        <Save className="h-4 w-4" />
                        Save Queue Rules
                      </Button>
                    </Card>
                  )}

                  {activeTab === "booking" && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Booking Rules</CardTitle>
                      </CardHeader>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <Label htmlFor="set-advance-booking-days">Advance Booking (days)</Label>
                          <Input
                            id="set-advance-booking-days"
                            type="number"
                            min={1}
                            value={rules.advanceDays}
                            onChange={(e) =>
                              setRules({ ...rules, advanceDays: Number(e.target.value) })
                            }
                          />
                          <p className="mt-1 text-xs text-[var(--text-faint)]">How many days ahead a customer can book.</p>
                        </div>
                        <div>
                          <Label htmlFor="set-cancel-window-hours">Cancel Window (hours)</Label>
                          <Input
                            id="set-cancel-window-hours"
                            type="number"
                            min={1}
                            value={rules.cancelHours}
                            onChange={(e) =>
                              setRules({ ...rules, cancelHours: Number(e.target.value) })
                            }
                          />
                          <p className="mt-1 text-xs text-[var(--text-faint)]">Customers can&apos;t cancel on their own inside this window; the counter still can.</p>
                        </div>
                        <div>
                          <Label htmlFor="set-slot-interval-minutes">Slot Interval (minutes)</Label>
                          <Select
                            id="set-slot-interval-minutes"
                            value={String(rules.slotInterval)}
                            onChange={(e) =>
                              setRules({ ...rules, slotInterval: Number(e.target.value) })
                            }
                          >
                            <option value="15">15 min</option>
                            <option value="30">30 min</option>
                            <option value="45">45 min</option>
                          </Select>
                          <p className="mt-1 text-xs text-[var(--text-faint)]">Gap between bookable times.</p>
                        </div>
                      </div>
                      <Button
                        className="mt-6"
                        onClick={() =>
                          handleSaveRules("Booking rules", ["advanceDays", "cancelHours"])
                        }
                      >
                        <Save className="h-4 w-4" />
                        Save Booking Rules
                      </Button>
                    </Card>
                  )}

                  {activeTab === "membership" && (
                    <div className="space-y-3">
                      <div className="flex justify-end">
                        <Button size="sm" onClick={openAddPlan}>
                          <Plus className="h-4 w-4" />
                          Add Plan
                        </Button>
                      </div>
                      {membershipPlans.length === 0 && (
                        <Card className="py-4">
                          <EmptyState
                            icon={Crown}
                            title="No membership plans yet"
                            description="Add one to offer member pricing."
                          />
                        </Card>
                      )}
                      {membershipPlans.map((plan) => (
                        <Card
                          key={plan.id}
                          className={`border-l-4 p-4 ${
                            plan.tier === "platinum"
                              ? "border-l-[var(--info)]"
                              : plan.tier === "gold"
                                ? "border-l-[var(--gold)]"
                                : "border-l-[var(--text-faint)]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="font-display text-lg font-semibold">
                                  {plan.name}
                                </p>
                                <StatusBadge status={plan.tier} />
                              </div>
                              <p className="mt-1 text-sm text-[var(--gold-soft)]">
                                {formatCurrency(plan.price)}/year ·{" "}
                                {plan.discountPercent}% off
                              </p>
                              <ul className="mt-2 space-y-1 text-xs text-[var(--text-muted)]">
                                {plan.benefits.map((b) => (
                                  <li key={b}>· {b}</li>
                                ))}
                              </ul>
                            </div>
                            <div className="flex shrink-0 flex-col items-end gap-2">
                              <Badge variant="default">
                                {plan.members} members
                              </Badge>
                              <div className="flex gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0"
                                  onClick={() => openEditPlan(plan)}
                                  aria-label={`Edit ${plan.name}`}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0 text-[var(--danger)]"
                                  onClick={() => handleDeletePlan(plan)}
                                  aria-label={`Delete ${plan.name}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        </Card>
                      ))}
                    </div>
                  )}

                  {activeTab === "notifications" && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Alerts</CardTitle>
                      </CardHeader>
                      <p className="text-sm text-[var(--text-muted)]">
                        Email and SMS alerts aren&apos;t connected yet, so there is
                        nothing to configure here. Opening hours are set per
                        branch under Branches.
                      </p>
                    </Card>
                  )}
            </motion.div>
          </div>
        </div>
      </PageTransition>

      <Modal
        open={addBranchOpen}
        onOpenChange={setAddBranchOpen}
        title="Add Branch"
        description="Create a new location and optionally set up chairs."
      >
        <form onSubmit={handleAddBranch} className="space-y-4">
          <div>
            <Label htmlFor="set-branch-name">Branch Name</Label>
            <Input
              id="set-branch-name"
              value={newBranchForm.name}
              onChange={(e) =>
                setNewBranchForm({ ...newBranchForm, name: e.target.value })
              }
              placeholder="Fade House Penang"
              required
            />
          </div>
          <div>
            <Label htmlFor="set-address-2">Address</Label>
            <Input
              id="set-address-2"
              value={newBranchForm.address}
              onChange={(e) =>
                setNewBranchForm({ ...newBranchForm, address: e.target.value })
              }
              placeholder="Street address"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="set-city">City</Label>
              <Input
                id="set-city"
                value={newBranchForm.city}
                onChange={(e) =>
                  setNewBranchForm({ ...newBranchForm, city: e.target.value })
                }
                placeholder="City"
              />
            </div>
            <div>
              <Label htmlFor="set-phone-2">Phone</Label>
              <Input
                id="set-phone-2"
                inputMode="tel"
                value={newBranchForm.phone}
                onChange={(e) =>
                  setNewBranchForm({ ...newBranchForm, phone: e.target.value })
                }
                placeholder="+60 3-0000 0000"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label>Opening Hours</Label>
              <OpenHoursField
                value={newBranchForm.openHours}
                onChange={(openHours) =>
                  setNewBranchForm({ ...newBranchForm, openHours })
                }
              />
            </div>
            <div>
              <Label htmlFor="set-number-of-chairs">Number of Chairs</Label>
              <Input
                id="set-number-of-chairs"
                type="number"
                min={0}
                value={newBranchForm.chairs}
                onChange={(e) =>
                  setNewBranchForm({
                    ...newBranchForm,
                    chairs: Number(e.target.value),
                  })
                }
              />
              <p className="mt-1 text-xs text-[var(--text-faint)]">
                One for each barber seat. You can add more later.
              </p>
            </div>
          </div>
          <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
            {isSubmitting ? "Creating…" : "Create Branch"}
          </Button>
        </form>
      </Modal>

      <Modal
        open={addServiceOpen}
        onOpenChange={setAddServiceOpen}
        title="Add Service"
        description="Add a new service to your menu."
      >
        <form onSubmit={handleAddService} className="space-y-4">
          <ImageUpload
            label="Service image"
            value={newServiceForm.imageUrl}
            onChange={(imageUrl) =>
              setNewServiceForm({ ...newServiceForm, imageUrl })
            }
          />
          <div>
            <Label htmlFor="set-service-name">Service Name</Label>
            <Input
              id="set-service-name"
              value={newServiceForm.name}
              onChange={(e) =>
                setNewServiceForm({ ...newServiceForm, name: e.target.value })
              }
              placeholder="Classic Cut"
              required
            />
          </div>
          <div>
            <Label htmlFor="set-category">Category</Label>
            <Input
              id="set-category"
              value={newServiceForm.category}
              onChange={(e) =>
                setNewServiceForm({
                  ...newServiceForm,
                  category: e.target.value,
                })
              }
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="set-duration-min">Duration (min)</Label>
              <Input
                id="set-duration-min"
                type="number"
                value={newServiceForm.durationMins}
                onChange={(e) =>
                  setNewServiceForm({
                    ...newServiceForm,
                    durationMins: Number(e.target.value),
                  })
                }
              />
            </div>
            <div>
              <Label htmlFor="set-price-rm">Price (RM)</Label>
              <Input
                id="set-price-rm"
                type="number"
                value={newServiceForm.price}
                onChange={(e) =>
                  setNewServiceForm({
                    ...newServiceForm,
                    price: Number(e.target.value),
                  })
                }
              />
            </div>
            <div>
              <Label htmlFor="set-member-price-rm">Member Price (RM)</Label>
              <Input
                id="set-member-price-rm"
                type="number"
                value={newServiceForm.membershipPrice}
                onChange={(e) =>
                  setNewServiceForm({
                    ...newServiceForm,
                    membershipPrice: Number(e.target.value),
                  })
                }
              />
            </div>
          </div>
          <Button type="submit" className="w-full" size="lg">
            Add Service
          </Button>
        </form>
      </Modal>

      <Modal
        open={planModalOpen}
        onOpenChange={setPlanModalOpen}
        title={editingPlanId ? "Edit Membership Plan" : "Add Membership Plan"}
        description="Plans set the member discount applied at checkout."
      >
        <form onSubmit={handleSubmitPlan} className="space-y-4">
          <div>
            <Label htmlFor="set-plan-name">Plan Name</Label>
            <Input
              id="set-plan-name"
              value={planForm.name}
              onChange={(e) =>
                setPlanForm({ ...planForm, name: e.target.value })
              }
              placeholder="Gold"
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="set-tier">Tier</Label>
              <Select
                id="set-tier"
                value={planForm.tier}
                onChange={(e) =>
                  setPlanForm({
                    ...planForm,
                    tier: e.target.value as MembershipPlan["tier"],
                  })
                }
              >
                <option value="silver">Silver</option>
                <option value="gold">Gold</option>
                <option value="platinum">Platinum</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="set-price-rm-year">Price (RM/year)</Label>
              <Input
                id="set-price-rm-year"
                type="number"
                min={0}
                value={planForm.price}
                onChange={(e) =>
                  setPlanForm({ ...planForm, price: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <Label htmlFor="set-discount">Discount (%)</Label>
              <Input
                id="set-discount"
                type="number"
                min={0}
                max={100}
                value={planForm.discountPercent}
                onChange={(e) =>
                  setPlanForm({
                    ...planForm,
                    discountPercent: Number(e.target.value),
                  })
                }
              />
            </div>
          </div>
          <div>
            <Label htmlFor="set-benefits-one-per-line">Benefits (one per line)</Label>
            <Textarea
              id="set-benefits-one-per-line"
              rows={4}
              value={planForm.benefits}
              onChange={(e) =>
                setPlanForm({ ...planForm, benefits: e.target.value })
              }
              placeholder={"15% off services\nPriority queue"}
            />
          </div>
          <div>
            <Label htmlFor="set-members">Members</Label>
            <Input
              id="set-members"
              type="number"
              min={0}
              value={planForm.members}
              onChange={(e) =>
                setPlanForm({ ...planForm, members: Number(e.target.value) })
              }
            />
          </div>
          <Button type="submit" className="w-full" size="lg">
            {editingPlanId ? "Save Changes" : "Add Plan"}
          </Button>
        </form>
      </Modal>

      <Modal
        open={addChairOpen}
        onOpenChange={(open) => (open ? setAddChairOpen(true) : closeChairModal())}
        title={editingChairId ? "Rename Chair" : "Add Chair"}
        description={
          editingChairId
            ? "Give this station a new name. Its number does not change."
            : "Add a new station to a branch."
        }
      >
        <form onSubmit={handleSubmitChair} className="space-y-4">
          {/* A chair belongs to its branch, so renaming never moves it. */}
          {!editingChairId && (
            <div>
              <Label htmlFor="set-branch">Branch</Label>
              <Select
                id="set-branch"
                value={chairBranchId}
                onChange={(e) => setChairBranchId(e.target.value)}
              >
                {activeBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <div>
            <Label>{editingChairId ? "Name" : "Label (optional)"}</Label>
            <Input
              value={chairLabel}
              onChange={(e) => setChairLabel(e.target.value)}
              placeholder="Chair 4"
            />
          </div>
          <Button
            type="submit"
            className="w-full"
            size="lg"
            loading={isSubmitting}
          >
            {editingChairId ? "Save Changes" : "Add Chair"}
          </Button>
        </form>
      </Modal>
    </>
  );
}
