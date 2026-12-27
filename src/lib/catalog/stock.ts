import type { Product } from "@/lib/types";

/** Units on the shelf at one branch. */
export function stockAt(product: Pick<Product, "stockByBranch">, branchId: string): number {
  return product.stockByBranch[branchId] ?? 0;
}

/** The same product with `delta` units added at one branch, never below zero. */
export function withStockChange(product: Product, branchId: string, delta: number): Product {
  return {
    ...product,
    stockByBranch: {
      ...product.stockByBranch,
      [branchId]: Math.max(0, stockAt(product, branchId) + delta),
    },
  };
}
