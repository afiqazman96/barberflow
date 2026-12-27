"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeftRight,
  Package,
  PackagePlus,
  Plus,
  Minus,
  Search,
  Boxes,
  Layers,
  Coins,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Topbar } from "@/components/layout/app-shell";
import { PageTransition } from "@/components/layout/page-transition";
import { Input, Label, Select } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { ImageUpload } from "@/components/ui/image-upload";
import { FeatureStatCard } from "@/components/domain/feature-stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/hooks/use-confirm";
import { stockAt } from "@/lib/catalog/stock";
import { useAppStore } from "@/lib/store/app-store";
import { formatCurrency } from "@/lib/utils";
import type { Product } from "@/lib/types";

const LOW_STOCK_THRESHOLD = 12;
/** Suggested reorder quantity brings a product back up to this many units. */
const RESTOCK_PAR_LEVEL = 20;

export default function OwnerInventoryPage() {
  const products = useAppStore((s) => s.products);
  const updateProduct = useAppStore((s) => s.updateProduct);
  const addProduct = useAppStore((s) => s.addProduct);
  const adjustStockAt = useAppStore((s) => s.adjustStock);
  const moveStock = useAppStore((s) => s.moveStock);
  const branches = useAppStore((s) => s.branches);
  const branchId = useAppStore((s) => s.branchId);
  const deleteProduct = useAppStore((s) => s.deleteProduct);
  const confirm = useConfirm();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showLowOnly, setShowLowOnly] = useState(false);
  const [openAdd, setOpenAdd] = useState(false);
  const [reorderFor, setReorderFor] = useState<Product | null>(null);
  const [reorderQty, setReorderQty] = useState("");
  const [moveFor, setMoveFor] = useState<Product | null>(null);
  const [moveTo, setMoveTo] = useState("");
  const [moveQty, setMoveQty] = useState("");
  const [form, setForm] = useState({
    name: "",
    category: "Styling",
    price: 40,
    stock: 20,
    sku: "",
    imageUrl: undefined as string | undefined,
  });

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))),
    [products],
  );

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchSearch =
        !search ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.sku.toLowerCase().includes(search.toLowerCase());
      const matchCat = categoryFilter === "all" || p.category === categoryFilter;
      const matchLow = !showLowOnly || stockAt(p, branchId) <= LOW_STOCK_THRESHOLD;
      return matchSearch && matchCat && matchLow;
    });
  }, [products, search, categoryFilter, showLowOnly, branchId]);

  // Every number on this page is for the branch picked in the header.
  const branchName = branches.find((b) => b.id === branchId)?.name ?? "this branch";
  const otherBranches = branches.filter((b) => b.id !== branchId);
  const onHand = (p: Product) => stockAt(p, branchId);
  const lowStock = products.filter((p) => onHand(p) <= LOW_STOCK_THRESHOLD);
  const totalValue = products.reduce((sum, p) => sum + p.price * onHand(p), 0);
  const totalUnits = products.reduce((sum, p) => sum + onHand(p), 0);

  function adjustStock(id: string, delta: number) {
    const p = products.find((x) => x.id === id);
    if (!p) return;
    const next = Math.max(0, onHand(p) + delta);
    adjustStockAt(id, branchId, delta);
    toast.success("Stock updated", {
      description: `${p.name} at ${branchName}: ${onHand(p)} → ${next}`,
    });
  }

  function openReorder(product: Product) {
    setReorderFor(product);
    setReorderQty(String(Math.max(0, RESTOCK_PAR_LEVEL - onHand(product))));
  }

  function handleReorder(e: React.FormEvent) {
    e.preventDefault();
    if (!reorderFor) return;
    const qty = Math.floor(Number(reorderQty) || 0);
    if (qty <= 0) {
      toast.error("Enter how many units came in");
      return;
    }
    const next = onHand(reorderFor) + qty;
    adjustStockAt(reorderFor.id, branchId, qty);
    toast.success("Stock received", {
      description: `${reorderFor.name} at ${branchName}: ${onHand(reorderFor)} → ${next}`,
    });
    setReorderFor(null);
    setReorderQty("");
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    const sku =
      form.sku.trim() ||
      `SKU-${form.name.slice(0, 3).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`;
    addProduct({
      name: form.name.trim(),
      category: form.category,
      price: Math.max(0, Number(form.price) || 0),
      openingStock: { branchId, units: Math.max(0, Math.floor(Number(form.stock) || 0)) },
      sku,
      imageUrl: form.imageUrl,
    });
    toast.success("Product added", { description: form.name });
    setForm({
      name: "",
      category: "Styling",
      price: 40,
      stock: 20,
      sku: "",
      imageUrl: undefined,
    });
    setOpenAdd(false);
  }

  function handleDeleteProduct(product: Product) {
    confirm.ask({
      title: `Remove ${product.name}?`,
      description: "Past sales keep their history, but it can no longer be sold.",
      confirmLabel: "Remove product",
      run: () => {
        deleteProduct(product.id);
        toast.success("Product removed", { description: product.name });
      },
    });
  }

  function openMove(product: Product) {
    setMoveFor(product);
    setMoveTo(otherBranches[0]?.id ?? "");
    setMoveQty("");
  }

  function handleMove(e: React.FormEvent) {
    e.preventDefault();
    // Read again: the till may have sold some while this was open.
    const product = products.find((p) => p.id === moveFor?.id);
    if (!product) return;
    const to = otherBranches.find((b) => b.id === moveTo);
    const qty = Math.floor(Number(moveQty) || 0);
    if (!to || qty <= 0) {
      toast.error("Enter how many units to move");
      return;
    }
    if (qty > onHand(product)) {
      toast.error(`${branchName} only has ${onHand(product)} left`);
      return;
    }
    moveStock(product.id, branchId, to.id, qty);
    toast.success(`${qty} moved to ${to.name}`, { description: product.name });
    setMoveFor(null);
  }

  function stockStatus(stock: number) {
    if (stock <= 5) return { label: "Critical", variant: "danger" as const };
    if (stock <= LOW_STOCK_THRESHOLD)
      return { label: "Low", variant: "warning" as const };
    return { label: "In Stock", variant: "success" as const };
  }

  return (
    <>
      <Topbar
        title="Inventory"
        actions={
          <div className="flex items-center gap-2">
            {lowStock.length > 0 && (
              <button
                type="button"
                onClick={() => setShowLowOnly(true)}
                aria-label="Show only low-stock products"
                className="hidden lg:block"
              >
                <Badge variant="warning" className="gap-1">
                  <AlertTriangle className="h-3 w-3" />
                  {lowStock.length} low stock
                </Badge>
              </button>
            )}
            <Button size="sm" onClick={() => setOpenAdd(true)}>
              <Plus className="h-4 w-4" />
              <span className="max-sm:sr-only">Add Product</span>
            </Button>
          </div>
        }
      />
      <PageTransition>
        <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6">
          {otherBranches.length > 0 && (
            <div>
              <h2 className="font-display text-lg font-semibold">Stock at {branchName}</h2>
              <p className="text-sm text-[var(--text-muted)]">
                Each branch keeps its own count. Switch branch at the top to see another one.
              </p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <FeatureStatCard
              icon={Package}
              tone="coral"
              value={String(products.length)}
              label="SKUs"
              delay={0}
            />
            <FeatureStatCard
              icon={Layers}
              tone="tangerine"
              value={String(totalUnits)}
              label="Total units"
              delay={0.05}
            />
            <FeatureStatCard
              icon={Coins}
              tone="sunyellow"
              value={formatCurrency(totalValue)}
              label="Retail value"
              delay={0.1}
            />
            <FeatureStatCard
              icon={AlertTriangle}
              tone="charcoal"
              value={String(lowStock.length)}
              label="Low stock alerts"
              delay={0.15}
            />
          </div>

          {lowStock.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl border border-[var(--warning)]/30 bg-[var(--warning)]/10 p-4"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 shrink-0 text-[var(--warning)]" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-[var(--warning)]">Low stock warning</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {lowStock.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => openReorder(p)}
                        className="flex items-center gap-1.5 rounded-lg border border-[var(--warning)]/30 bg-[var(--bg)] px-2.5 py-1 text-xs font-medium text-[var(--text)] transition hover:bg-[var(--warning)]/10"
                      >
                        <PackagePlus className="h-3.5 w-3.5 text-[var(--warning)]" />
                        {p.name} · {onHand(p)} left
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
              <Input
                className="pl-10"
                placeholder="Search products or SKU…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="sm:w-auto"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <button
              onClick={() => setShowLowOnly(!showLowOnly)}
              className={`rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                showLowOnly
                  ? "bg-[var(--warning)]/15 text-[var(--warning)] ring-1 ring-[var(--warning)]/30"
                  : "bg-[var(--bg-muted)] text-[var(--text-muted)]"
              }`}
            >
              Low Stock Only
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((product, i) => {
              const stock = onHand(product);
              const status = stockStatus(stock);
              const stockPct = Math.min(100, (stock / 50) * 100);
              return (
                <motion.div
                  key={product.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                >
                  <Card className="p-4">
                    <div className="mb-3 flex items-start justify-between">
                      <div className="flex gap-3">
                        {product.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            className="h-12 w-12 rounded-xl object-cover ring-1 ring-[var(--border)]"
                          />
                        ) : (
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--bg-muted)]">
                            <Package className="h-5 w-5 text-[var(--gold-soft)]" />
                          </div>
                        )}
                        <div>
                          <p className="font-medium">{product.name}</p>
                          <p className="text-xs text-[var(--text-faint)]">
                            {product.sku} · {product.category}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Badge variant={status.variant}>{status.label}</Badge>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`Remove ${product.name}`}
                          onClick={() => handleDeleteProduct(product)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <div className="mb-3">
                      <ImageUpload
                        label="Product image"
                        value={product.imageUrl}
                        onChange={(imageUrl) =>
                          updateProduct(product.id, { imageUrl })
                        }
                        previewClassName="h-20 w-20"
                      />
                    </div>

                    <div className="mb-3">
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="text-[var(--text-muted)]">Stock level</span>
                        <span className="font-semibold">{stock} units</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                        <div
                          className={`h-full rounded-full transition-all ${
                            stock <= 5
                              ? "bg-[var(--danger)]"
                              : stock <= LOW_STOCK_THRESHOLD
                                ? "bg-[var(--warning)]"
                                : "gold-gradient"
                          }`}
                          style={{ width: `${stockPct}%` }}
                        />
                      </div>
                      {otherBranches.length > 0 && (
                        <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                          {otherBranches.map((b) => (
                            <li key={b.id}>
                              {b.name}:{" "}
                              <span className="font-semibold tabular-nums text-[var(--text)]">
                                {stockAt(product, b.id)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="mb-4 flex items-center justify-between">
                      <span className="font-display text-lg font-semibold text-[var(--gold-soft)]">
                        {formatCurrency(product.price)}
                      </span>
                      <span className="text-xs text-[var(--text-faint)]">
                        Value: {formatCurrency(product.price * stock)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => adjustStock(product.id, -1)}
                        disabled={stock <= 0}
                      >
                        <Minus className="h-4 w-4" />
                        Remove
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        onClick={() => adjustStock(product.id, 1)}
                      >
                        <Plus className="h-4 w-4" />
                        Add
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => adjustStock(product.id, 10)}
                      >
                        <Boxes className="h-4 w-4" />
                        +10
                      </Button>
                    </div>
                    {otherBranches.length > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-2 w-full"
                        onClick={() => openMove(product)}
                        disabled={stock <= 0}
                      >
                        <ArrowLeftRight className="h-4 w-4" />
                        Move to another branch
                      </Button>
                    )}
                    {stock <= LOW_STOCK_THRESHOLD && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-2 w-full border-[var(--warning)]/30 text-[var(--warning)] hover:bg-[var(--warning)]/10"
                        onClick={() => openReorder(product)}
                      >
                        <PackagePlus className="h-4 w-4" />
                        Reorder
                      </Button>
                    )}
                  </Card>
                </motion.div>
              );
            })}
          </div>

          {filtered.length === 0 && (
            <Card className="py-4">
              <EmptyState
                icon={Package}
                title="No products match your filters"
                description="Try a different search or category, or add a new product."
              />
            </Card>
          )}
        </div>
      </PageTransition>

      <Modal
        open={openAdd}
        onOpenChange={setOpenAdd}
        title="Add Product"
        description="New retail SKU for POS & inventory"
      >
        <form onSubmit={handleAdd} className="space-y-3">
          <ImageUpload
            label="Product image"
            value={form.imageUrl}
            onChange={(imageUrl) => setForm({ ...form, imageUrl })}
          />
          <div>
            <Label>Name</Label>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Category</Label>
              <Input
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
            </div>
            <div>
              <Label>SKU</Label>
              <Input
                value={form.sku}
                placeholder="Auto if empty"
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Price (MYR)</Label>
              <Input
                type="number"
                min={0}
                step={0.01}
                value={form.price}
                onChange={(e) =>
                  setForm({ ...form, price: Math.max(0, Number(e.target.value) || 0) })
                }
              />
            </div>
            <div>
              <Label>
                {otherBranches.length > 0 ? `Opening stock · ${branchName}` : "Opening Stock"}
              </Label>
              <Input
                type="number"
                min={0}
                value={form.stock}
                onChange={(e) =>
                  setForm({ ...form, stock: Math.max(0, Number(e.target.value) || 0) })
                }
              />
            </div>
          </div>
          <Button type="submit" className="w-full">
            Create Product
          </Button>
        </form>
      </Modal>

      <Modal
        open={!!reorderFor}
        onOpenChange={(open) => !open && setReorderFor(null)}
        title={reorderFor ? `Reorder ${reorderFor.name}` : ""}
        description={
          reorderFor
            ? `${onHand(reorderFor)} units at ${branchName} · ${reorderFor.sku}`
            : undefined
        }
      >
        {reorderFor && (
          <form onSubmit={handleReorder} className="space-y-4">
            <div>
              <Label htmlFor="reorder-qty">Units received</Label>
              <Input
                id="reorder-qty"
                type="number"
                min={1}
                value={reorderQty}
                onChange={(e) => setReorderQty(e.target.value)}
                autoFocus
              />
              <p className="mt-1.5 text-xs text-[var(--text-faint)]">
                Suggested to bring stock back up to {RESTOCK_PAR_LEVEL} units —
                adjust to match what actually arrived.
              </p>
            </div>
            <Button type="submit" className="w-full">
              <PackagePlus className="h-4 w-4" />
              Record Delivery
            </Button>
          </form>
        )}
      </Modal>

      <Modal
        open={!!moveFor}
        onOpenChange={(open) => !open && setMoveFor(null)}
        title={moveFor ? `Move ${moveFor.name}` : ""}
        description={moveFor ? `${branchName} has ${onHand(moveFor)} units` : undefined}
      >
        {moveFor && (
          <form onSubmit={handleMove} className="space-y-4">
            <div>
              <Label htmlFor="move-to">Send to</Label>
              <Select id="move-to" value={moveTo} onChange={(e) => setMoveTo(e.target.value)}>
                {otherBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} (has {stockAt(moveFor, b.id)})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="move-qty">Units to move</Label>
              <Input
                id="move-qty"
                type="number"
                min={1}
                value={moveQty}
                onChange={(e) => setMoveQty(e.target.value)}
                autoFocus
              />
            </div>
            <Button type="submit" className="w-full">
              <ArrowLeftRight className="h-4 w-4" />
              Move stock
            </Button>
          </form>
        )}
      </Modal>

      {confirm.node}
    </>
  );
}
