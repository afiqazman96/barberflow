-- A membership runs for one year from the day it is paid for.
--
-- `membershipUntil` is the last day it is good for, on the shop's calendar.
-- Each sale that sold a plan also keeps what it gave and what the customer
-- held before it, so voiding the sale can put them back exactly.

ALTER TABLE "customers" ADD COLUMN "membershipUntil" DATE;

ALTER TABLE "sales"
  ADD COLUMN "membershipUntil" DATE,
  ADD COLUMN "prevMembership" "MembershipTier",
  ADD COLUMN "prevMembershipPlanId" TEXT,
  ADD COLUMN "prevMembershipUntil" DATE;

-- Plans already sold: a year from the day they were paid for. Nobody could
-- hold an earlier, dated membership before this, so voiding one ends it.
UPDATE "sales" s
SET "membershipUntil" = (
      (s."paidAt" AT TIME ZONE 'UTC' AT TIME ZONE COALESCE(
        (SELECT ts."timezone" FROM "tenant_settings" ts WHERE ts."tenantId" = s."tenantId"),
        'Asia/Kuala_Lumpur'))::date + INTERVAL '1 year')::date,
    "prevMembership" = 'NONE'
WHERE s."membershipPlanId" IS NOT NULL;

-- Members today: a year from their latest standing plan sale, or from now for
-- those the owner set by hand, whose start was never recorded.
UPDATE "customers" c
SET "membershipUntil" = COALESCE(
  (SELECT MAX(s."membershipUntil") FROM "sales" s
    WHERE s."customerId" = c."id"
      AND s."membershipPlanId" = c."membershipPlanId"
      AND s."voidedAt" IS NULL),
  ((now() AT TIME ZONE COALESCE(
      (SELECT ts."timezone" FROM "tenant_settings" ts WHERE ts."tenantId" = c."tenantId"),
      'Asia/Kuala_Lumpur'))::date + INTERVAL '1 year')::date)
WHERE c."membership" <> 'NONE';
