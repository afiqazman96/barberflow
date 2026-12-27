"use client";

import { Sparkles } from "lucide-react";
import { Label, Select } from "@/components/ui/input";
import { newUntil, planOffer, type Holding } from "@/lib/membership";
import type { Customer, MembershipPlan } from "@/lib/types";
import { formatCurrency, formatDate, todayIso } from "@/lib/utils";

/**
 * The plan being sold on this bill, offering only what this customer may buy:
 * any plan to a non-member, a higher one to a member, and their own again once
 * it is close to running out.
 */
export function MembershipPicker({
  customer,
  plans,
  planId,
  onChange,
  saving,
}: {
  customer: Customer | null | undefined;
  plans: MembershipPlan[];
  planId: string | null;
  onChange: (planId: string | null) => void;
  /** What a plan would take off the services on this bill. */
  saving: number;
}) {
  const today = todayIso();
  const held: Holding = {
    tier: customer?.membership ?? "none",
    until: customer?.membershipUntil,
  };
  const member = held.tier !== "none";
  const offers = plans.flatMap((plan) => {
    const offer = planOffer(held, plan.tier, today);
    // One already on the bill stays listed, so it can always be taken off.
    return offer || plan.id === planId ? [{ plan, offer }] : [];
  });
  const picked = offers.find((o) => o.plan.id === planId);

  return (
    <div className="mb-3">
      <Label className="flex items-center gap-1.5 text-xs">
        <Sparkles className="h-3.5 w-3.5 text-[var(--gold-soft)]" />
        Membership
        <span className="font-normal text-[var(--text-faint)]">
          {member
            ? held.until
              ? `· active until ${formatDate(held.until)}`
              : "· active"
            : "· sell a 1-year plan on this visit"}
        </span>
      </Label>
      {offers.length === 0 && member ? (
        <p className="mt-1 rounded-xl bg-[var(--bg-muted)] px-4 py-3 text-sm text-[var(--text-muted)]">
          Already a <span className="font-semibold capitalize">{held.tier}</span> member, no plan to sell
        </p>
      ) : (
        <Select
          value={planId ?? ""}
          onChange={(e) => onChange(e.target.value || null)}
          className="mt-1"
        >
          <option value="">{member ? "Keep current plan" : "No membership"}</option>
          {offers.map(({ plan, offer }) => (
            <option key={plan.id} value={plan.id}>
              {offer === "upgrade" ? "Upgrade to " : offer === "renew" ? "Renew " : ""}
              {plan.name} · {formatCurrency(plan.price)}/year
            </option>
          ))}
        </Select>
      )}
      {picked ? (
        <p className="mt-1.5 text-xs text-[var(--gold-soft)]">
          {picked.plan.name} added to this sale · {formatCurrency(picked.plan.price)}
          {picked.offer && ` · valid until ${formatDate(newUntil(picked.offer, held, today))}`}
        </p>
      ) : !member && customer?.lapsedMembership && customer.membershipUntil ? (
        <p className="mt-1.5 text-xs text-[var(--warning)]">
          <span className="capitalize">{customer.lapsedMembership}</span> membership ended{" "}
          {formatDate(customer.membershipUntil)}
        </p>
      ) : (
        saving > 0 && (
          <p className="mt-1.5 text-xs text-[var(--text-faint)]">
            Adding a plan saves {formatCurrency(saving)} on this visit
          </p>
        )
      )}
    </div>
  );
}

/** "Active until 27 Dec 2027", or when it ended. Nothing for a non-member. */
export function MembershipValidity({ customer }: { customer: Customer }) {
  if (!customer.membershipUntil) return null;
  const until = formatDate(customer.membershipUntil);
  if (customer.membership !== "none") {
    return <p className="mt-1 text-sm text-[var(--text-muted)]">Active until {until}</p>;
  }
  if (!customer.lapsedMembership) return null;
  return (
    <p className="mt-1 text-sm text-[var(--warning)]">
      <span className="capitalize">{customer.lapsedMembership}</span> ended {until}
    </p>
  );
}
