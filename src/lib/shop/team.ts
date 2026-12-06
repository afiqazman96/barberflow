import "server-only";

import { createHash } from "node:crypto";

import type { StaffRole } from "@/generated/prisma/enums";
import { appBranchStatusFor } from "@/lib/branches/status";
import { prisma } from "@/lib/prisma";
import { appStatusFor } from "@/lib/staff/status";
import type { Branch, BusinessProfile, Chair, StaffMember } from "@/lib/types";

import { effectiveBranchIdsFor } from "./effective-branch";
import { dateColumn } from "./queries";

/**
 * Who works where, and the shop's own details — what every screen used to
 * read from the browser's fixtures.
 *
 * Contact details are the owner's business only: everyone else gets their
 * colleagues' names, roles and seats, and a customer gets the barbers.
 */

const ROLE = {
  OWNER: "owner",
  CASHIER: "cashier",
  BARBER: "barber",
} as const satisfies Record<StaffRole, StaffMember["role"]>;

/** The sales figures on a `StaffMember` come from `hydrateSales`, not here. */
const NO_FIGURES = {
  todaySales: 0,
  todayCommission: 0,
  todayCustomers: 0,
  monthlySales: 0,
  monthlyCommission: 0,
} as const;

export async function teamFor(
  tenantId: string,
  opts: {
    /** Limit to these branches (and the shop's owners, who span them all). */
    branchIds?: string[];
    barbersOnly?: boolean;
    withContacts: boolean;
  },
): Promise<StaffMember[]> {
  // A branch's team is anyone whose home branch is here, OR who is
  // currently covering here via an open shift — resolved in JS below since
  // "exclude someone whose home branch matches but who's covering
  // elsewhere today" isn't a filter Prisma can express in one query.
  //
  // An owner has no home branch of their own (`Staff.branchId` is always
  // null for OWNER) — they're everywhere, unless they've opted into acting
  // as a barber by taking a chair, in which case they're scoped to that
  // chair's branch like anyone else. `roleFilter` and `branchFilter` each
  // own a top-level `OR`, so they're combined via `AND` below instead of
  // flat-spread — spreading two objects that both have an `OR` key would
  // silently let the second clobber the first.
  const roleFilter = opts.barbersOnly
    ? {
        OR: [
          { role: "BARBER" as const },
          { role: "OWNER" as const, chairId: { not: null } },
        ],
      }
    : {};

  const branchFilter = opts.branchIds
    ? {
        OR: [
          { branchId: { in: opts.branchIds } },
          { shifts: { some: { endedAt: null, branchId: { in: opts.branchIds } } } },
          ...(opts.barbersOnly
            ? [
                {
                  role: "OWNER" as const,
                  chairId: { not: null },
                  chair: { branchId: { in: opts.branchIds } },
                },
              ]
            : [{ role: "OWNER" as const }]),
        ],
      }
    : {};

  const rows = await prisma.staff.findMany({
    where: {
      tenantId,
      AND: [roleFilter, branchFilter],
      ...(opts.barbersOnly ? { active: true } : {}),
      ...(opts.withContacts ? {} : { active: true }),
    },
    orderBy: [{ createdAt: "asc" }, { name: "asc" }],
    select: {
      id: true,
      branchId: true,
      name: true,
      role: true,
      phone: true,
      email: true,
      active: true,
      mustChangePassword: true,
      avatarUrl: true,
      status: true,
      chairId: true,
      specialty: true,
      monthlyTarget: true,
      rating: true,
    },
  });

  const effective = await effectiveBranchIdsFor(rows);

  return rows
    .filter((r) => {
      if (!opts.branchIds) return true;
      // An admin owner (no chair) spans every branch, same as always. An
      // owner acting as a barber is scoped like one, via `effective` below.
      if (r.role === "OWNER" && !r.chairId) return true;
      const eff = effective.get(r.id) ?? null;
      // Drop a "covering-out" row: home branch matched the filter above,
      // but their open shift says they're actually somewhere else.
      return eff !== null && opts.branchIds.includes(eff);
    })
    .map((r) => ({
      id: r.id,
      branchId: effective.get(r.id) ?? r.branchId ?? "",
      homeBranchId: r.branchId ?? "",
      name: r.name,
      role: ROLE[r.role],
      phone: opts.withContacts ? (r.phone ?? "") : "",
      email: opts.withContacts ? r.email : "",
      // Never sent; the field is a leftover of the prototype's demo logins.
      password: "",
      active: r.active,
      mustChangePassword: opts.withContacts ? r.mustChangePassword : undefined,
      avatar: r.avatarUrl ?? undefined,
      status: appStatusFor(r.status),
      chairId: r.chairId,
      specialty: r.specialty ?? "",
      monthlyTarget: r.monthlyTarget === null ? 0 : Number(r.monthlyTarget),
      rating: r.rating === null ? 0 : Number(r.rating),
      ...NO_FIGURES,
    }));
}

/**
 * Every branch in the shop, with how many are waiting there today and the
 * average wait they were quoted — what the customer's shop cards show.
 */
export async function branchesFor(tenantId: string, today: string): Promise<Branch[]> {
  const rows = await prisma.branch.findMany({
    // Archived branches are retired, not deleted: their history stays in the
    // database, but they must stop appearing anywhere a branch can be picked
    // — the switcher, POS, booking, and this feeds the customer-facing QR/
    // booking pages too (`publicShopSnapshot` below calls this same function).
    where: { tenantId, archived: false },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      tenantId: true,
      name: true,
      address: true,
      city: true,
      phone: true,
      status: true,
      openHours: true,
      _count: { select: { chairs: true } },
    },
  });
  const waiting = await prisma.queueTicket.groupBy({
    by: ["branchId"],
    where: {
      branchId: { in: rows.map((r) => r.id) },
      queueDate: dateColumn(today),
      status: { in: ["WAITING", "CALLED"] },
    },
    _count: { _all: true },
    _avg: { estimatedWaitMins: true },
  });
  const line = new Map(waiting.map((w) => [w.branchId, w]));

  return rows.map((r) => ({
    id: r.id,
    tenantId: r.tenantId,
    name: r.name,
    address: r.address ?? "",
    city: r.city ?? "",
    phone: r.phone ?? "",
    status: appBranchStatusFor(r.status),
    openHours: r.openHours ?? "",
    chairs: r._count.chairs,
    queueCount: line.get(r.id)?._count._all ?? 0,
    avgWaitMins: Math.round(line.get(r.id)?._avg.estimatedWaitMins ?? 0),
  }));
}

export async function chairsAt(branchIds: string[]): Promise<Chair[]> {
  const rows = await prisma.chair.findMany({
    where: { branchId: { in: branchIds } },
    orderBy: [{ branchId: "asc" }, { number: "asc" }],
    select: {
      id: true,
      branchId: true,
      number: true,
      label: true,
      staff: { select: { id: true } },
    },
  });
  return rows.map(({ staff, ...chair }) => ({ ...chair, staffId: staff?.id ?? null }));
}

/**
 * The shop's name, contacts and logo, as printed on receipts. An uploaded
 * logo is served by `/api/catalog/image/logo/...` rather than inlined, like
 * the catalogue's pictures; its version is a hash of the image itself.
 */
export async function businessProfileFor(tenantId: string): Promise<BusinessProfile> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      name: true,
      logoUrl: true,
      settings: {
        select: { phone: true, email: true, address: true, taxId: true, logoUrl: true },
      },
    },
  });
  const logo = tenant?.settings?.logoUrl ?? tenant?.logoUrl ?? null;
  const logoUrl = !logo
    ? undefined
    : /^https?:\/\//i.test(logo)
      ? logo
      : `/api/catalog/image/logo/${tenantId}?v=${createHash("sha1").update(logo).digest("hex").slice(0, 12)}`;

  return {
    name: tenant?.name ?? "",
    phone: tenant?.settings?.phone ?? "",
    email: tenant?.settings?.email ?? "",
    address: tenant?.settings?.address ?? "",
    taxId: tenant?.settings?.taxId ?? "",
    logoUrl,
  };
}
