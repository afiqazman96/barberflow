-- Stock is counted per branch. Until now a product had one number for the
-- whole shop, so a sale at one branch emptied the shelf at all of them.
CREATE TABLE "product_stocks" (
    "productId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_stocks_pkey" PRIMARY KEY ("productId", "branchId")
);

CREATE INDEX "product_stocks_branchId_idx" ON "product_stocks"("branchId");

ALTER TABLE "product_stocks" ADD CONSTRAINT "product_stocks_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_stocks" ADD CONSTRAINT "product_stocks_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS is not inherited — new tables start with rowsecurity = false (see AGENTS.md).
ALTER TABLE public.product_stocks ENABLE ROW LEVEL SECURITY;

-- Nobody recorded which branch the old number was counted at, so all of it
-- goes to the shop's first open branch: the total is unchanged, and the owner
-- moves the rest from the Inventory screen. A missing row means none in stock.
-- "products"."stock" stays for the release still running while this deploys.
INSERT INTO "product_stocks" ("productId", "branchId", "stock")
SELECT p."id", b."id", GREATEST(p."stock", 0)
FROM "products" p
JOIN LATERAL (
  SELECT br."id" FROM "branches" br
  WHERE br."tenantId" = p."tenantId"
  ORDER BY br."archived", br."createdAt", br."id"
  LIMIT 1
) b ON TRUE;

-- The row carries a branchId, so `broadcast_shop_change` pokes that branch.
CREATE TRIGGER product_stocks_broadcast
AFTER INSERT OR UPDATE OR DELETE ON public.product_stocks
FOR EACH ROW EXECUTE FUNCTION public.broadcast_shop_change();
