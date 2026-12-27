import "server-only";

import { requireShopSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import type { FeatureKey, Package, PlatformAdminEntry, SupportTicket, Tenant } from "@/lib/types";

import {
  FEATURE_FROM_PRISMA,
  packageDto,
  pickOwnerStaff,
  platformAdminDto,
  tenantDto,
  ticketDto,
} from "./dto";

/**
 * A shop session's own tenant, with its package's feature row — what the
 * portal shell needs to block a suspended shop and gate nav items by plan.
 * Scoped by the caller's own `tenantId`, never a client-supplied one.
 */
export async function myTenantFor(
  tenantId: string,
): Promise<{ tenant: Tenant; features: Record<FeatureKey, boolean> } | null> {
  const t = await prisma.tenant.findUnique({
    where: { id: tenantId },
    include: {
      ...TENANT_INCLUDE,
      package: {
        select: { name: true, featureFlags: { select: { feature: true, enabled: true } } },
      },
    },
  });
  if (!t) return null;
  const features = {} as Record<FeatureKey, boolean>;
  for (const f of t.package.featureFlags) features[FEATURE_FROM_PRISMA[f.feature]] = f.enabled;
  return {
    tenant: tenantDto(
      t,
      { branches: t._count.branches, staff: t._count.staff },
      pickOwnerStaff(t.staff, t.ownerEmail),
    ),
    features,
  };
}

const TENANT_INCLUDE = {
  package: { select: { name: true } },
  _count: { select: { branches: true, staff: true } },
  staff: {
    where: { role: "OWNER" as const },
    select: { email: true, mustChangePassword: true, lastLoginAt: true, createdAt: true },
  },
};

/** One tenant, freshly computed — what a mutating action hands back so the
 * client never has to re-derive status/mrr/trial logic itself. */
export async function tenantByIdDto(tenantId: string): Promise<Tenant | null> {
  const t = await prisma.tenant.findUnique({
    where: { id: tenantId },
    include: TENANT_INCLUDE,
  });
  if (!t) return null;
  return tenantDto(
    t,
    { branches: t._count.branches, staff: t._count.staff },
    pickOwnerStaff(t.staff, t.ownerEmail),
  );
}

/** Every tenant, newest first, with its owner's account status. */
export async function tenantsFor(): Promise<Tenant[]> {
  const rows = await prisma.tenant.findMany({
    orderBy: { createdAt: "desc" },
    include: TENANT_INCLUDE,
  });
  return rows.map((t) =>
    tenantDto(
      t,
      { branches: t._count.branches, staff: t._count.staff },
      pickOwnerStaff(t.staff, t.ownerEmail),
    ),
  );
}

/** Every package, and the feature matrix keyed by package id. */
export async function packagesFor(): Promise<{
  packages: Package[];
  featureMatrix: Record<string, Record<FeatureKey, boolean>>;
}> {
  const rows = await prisma.package.findMany({
    orderBy: { price: "asc" },
    include: { featureFlags: { select: { feature: true, enabled: true } } },
  });
  const packages: Package[] = [];
  const featureMatrix: Record<string, Record<FeatureKey, boolean>> = {};
  for (const row of rows) {
    const { pkg, features } = packageDto(row, row.featureFlags);
    packages.push(pkg);
    featureMatrix[row.id] = features;
  }
  return { packages, featureMatrix };
}

/** Every login to the Super Admin console itself, newest first. */
export async function platformAdminsFor(): Promise<PlatformAdminEntry[]> {
  const rows = await prisma.platformAdmin.findMany({
    orderBy: { createdAt: "desc" },
  });
  return rows.map(platformAdminDto);
}

/** Every support ticket, newest first. */
export async function supportTicketsFor(): Promise<SupportTicket[]> {
  const rows = await prisma.supportTicket.findMany({
    orderBy: { createdAt: "desc" },
    include: { tenant: { select: { name: true } } },
  });
  return rows.map(ticketDto);
}

/** The signed-in shop session's own tenant's tickets, newest first. */
export async function myTicketsFor(): Promise<SupportTicket[]> {
  const { staff } = await requireShopSession();
  const rows = await prisma.supportTicket.findMany({
    where: { tenantId: staff.tenantId },
    orderBy: { createdAt: "desc" },
    include: { tenant: { select: { name: true } } },
  });
  return rows.map(ticketDto);
}
