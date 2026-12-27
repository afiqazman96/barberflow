"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  User,
  Phone,
  Crown,
  Check,
  History,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { recognisePhone } from "@/lib/customers/actions";
import { readDeviceProfile, saveDeviceProfile } from "@/lib/customers/device";
import { requestMembershipInterest } from "@/lib/catalog/actions";
import { useAppStore } from "@/lib/store/app-store";
import type { Customer, MembershipPlan } from "@/lib/types";
import { cn, formatCurrency } from "@/lib/utils";
import { toast } from "sonner";

type StoredMembership = Customer["membership"];

export default function ProfilePage() {
  const membershipPlans = useAppStore((s) => s.membershipPlans);
  const branchId = useAppStore((s) => s.branchId);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [membership, setMembership] = useState<StoredMembership>("none");
  const [saved, setSaved] = useState(false);
  const [pendingPlan, setPendingPlan] = useState<MembershipPlan | null>(null);
  const [activating, setActivating] = useState(false);

  useEffect(() => {
    const saved = readDeviceProfile();
    setName(saved.name ?? "");
    setPhone(saved.phone ?? "");
    setMembership(saved.membership ?? "none");
    if (!saved.phone || !branchId) return;
    // Membership is bought and renewed at the counter, so the shop has the
    // last word on it, not this phone.
    let current = true;
    void recognisePhone(branchId, saved.phone)
      .then((found) => {
        if (!current) return;
        setMembership(found.membership);
        saveDeviceProfile({ membership: found.membership });
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [branchId]);

  function persist(patch: Partial<{ name: string; phone: string; membership: StoredMembership }>) {
    saveDeviceProfile({ name, phone, membership, ...patch });
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    persist({ name, phone });
    setSaved(true);
    toast.success("Profile saved");
    setTimeout(() => setSaved(false), 2000);
  }

  async function handleConfirmUpgrade() {
    if (!pendingPlan) return;
    if (!name.trim() || !phone.trim()) {
      toast.error("Add your name and phone above first");
      return;
    }
    setActivating(true);
    const result = await requestMembershipInterest({
      branchId,
      name,
      phone,
      planName: pendingPlan.name,
    });
    setActivating(false);
    if (!result.ok) {
      toast.error("Couldn't send your request", { description: result.error });
      return;
    }
    toast.success("Request sent", {
      description: `Pay and activate ${pendingPlan.name} at the counter on your next visit`,
    });
    setPendingPlan(null);
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-xl font-bold">Profile</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Guest account · no sign-up required
        </p>
      </header>

      <Card className="p-4">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--gold)]/20 font-display text-xl font-bold text-[var(--gold-soft)]">
            {name
              .split(" ")
              .map((n) => n[0])
              .join("")
              .slice(0, 2)
              .toUpperCase() || "?"}
          </div>
          <div>
            <p className="font-display text-lg font-semibold">{name || "Guest"}</p>
            <StatusBadge status={membership} />

          </div>
        </div>
      </Card>

      <form onSubmit={handleSave} className="space-y-4">
        <Card className="p-4">
          <CardHeader className="mb-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <User className="h-4 w-4 text-[var(--gold-soft)]" />
                Your Details
              </CardTitle>
              <CardDescription>
                Saved locally on this device
              </CardDescription>
            </div>
          </CardHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="profile-name">Name</Label>
              <Input
                id="profile-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="profile-phone">Phone</Label>
              <Input
                id="profile-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>
          <Button type="submit" className="mt-4 w-full" variant={saved ? "success" : "default"}>
            {saved ? (
              <>
                <Check className="h-4 w-4" /> Saved
              </>
            ) : (
              "Save Profile"
            )}
          </Button>
        </Card>
      </form>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <Crown className="h-4 w-4 text-[var(--gold-soft)]" />
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-[var(--text-faint)]">
            Membership Plans
          </h2>
        </div>
        <div className="space-y-3">
          {membershipPlans.map((plan, i) => (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 * i }}
            >
              <Card
                className={cn(
                  "p-4",
                  plan.tier === "gold" && "border-[var(--gold)]/30",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display font-semibold">{plan.name}</h3>
                      {plan.tier === "gold" && (
                        <Badge variant="gold">
                          <Sparkles className="h-3 w-3" /> Popular
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      {plan.discountPercent}% off · {plan.members} members
                    </p>
                  </div>
                  <p className="font-display text-lg font-bold text-[var(--gold-soft)]">
                    {formatCurrency(plan.price)}
                    <span className="text-xs font-normal text-[var(--text-faint)]">
                      /year
                    </span>
                  </p>
                </div>
                <ul className="mt-3 space-y-1">
                  {plan.benefits.map((b) => (
                    <li
                      key={b}
                      className="flex items-center gap-2 text-xs text-[var(--text-muted)]"
                    >
                      <Check className="h-3 w-3 shrink-0 text-[var(--success)]" />
                      {b}
                    </li>
                  ))}
                </ul>
                {membership === plan.tier ? (
                  <Button variant="outline" size="sm" className="mt-4 w-full" disabled>
                    <Check className="h-4 w-4" /> Your current plan
                  </Button>
                ) : (
                  <Button
                    variant={plan.tier === "gold" ? "default" : "outline"}
                    size="sm"
                    className="mt-4 w-full"
                    onClick={() => setPendingPlan(plan)}
                  >
                    Join {plan.name}
                  </Button>
                )}
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <History className="h-4 w-4 text-[var(--gold-soft)]" />
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-[var(--text-faint)]">
            Recent Visits
          </h2>
        </div>
        <Card className="p-4">
          <EmptyState
            icon={History}
            title="No visit history yet"
            description="Sign in with your phone number to see your visits — until then, ask at the front desk for past receipts."
          />
        </Card>
      </section>

      <Card className="flex items-center gap-3 p-4 text-sm text-[var(--text-muted)]">
        <Phone className="h-5 w-5 shrink-0 text-[var(--gold-soft)]" />
        Need help? Call your branch or ask at the front desk.
      </Card>

      <Modal
        open={!!pendingPlan}
        onOpenChange={(open) => !open && setPendingPlan(null)}
        title={pendingPlan ? `Join ${pendingPlan.name}` : ""}
        description={
          pendingPlan
            ? `${formatCurrency(pendingPlan.price)}/year · ${pendingPlan.discountPercent}% off every visit`
            : ""
        }
      >
        {pendingPlan && (
          <div className="space-y-4">
            <ul className="space-y-1.5">
              {pendingPlan.benefits.map((b) => (
                <li
                  key={b}
                  className="flex items-center gap-2 text-sm text-[var(--text-muted)]"
                >
                  <Check className="h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                  {b}
                </li>
              ))}
            </ul>
            <p className="text-xs text-[var(--text-faint)]">
              We don't take payment online — this lets the counter know you
              want in. Pay and activate {pendingPlan.name} on your next visit.
            </p>
            <Button
              className="w-full"
              size="lg"
              onClick={handleConfirmUpgrade}
              loading={activating}
            >
              {activating ? "Sending…" : "I'm Interested"}
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
