"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowDownRight, ArrowUpRight, ChevronDown, Scissors } from "lucide-react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

// A single-hue amber ramp for rank position — not five decorative colors.
// Burnt orange stays reserved for genuine "needs attention" semantics, so it
// never appears here even though rank 3+ previously borrowed it.
const DONUT_COLORS = [
  "var(--gold)",
  "var(--gold-soft)",
  "var(--gold-dim)",
  "var(--coral-soft)",
  "var(--text-faint)",
];

const tooltipStyle = {
  background: "var(--bg-card)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  fontSize: 12,
  color: "var(--text)",
};

export function SalesChart({
  data,
  title = "Sales Trend",
  periodLabel,
  readout,
  tint = "gold",
}: {
  data: { day: string; sales: number }[];
  title?: string;
  /** e.g. "Last 7 days" — shown as a small pill next to the title. */
  periodLabel?: string;
  /** Optional headline figure + day-over-day chip shown above the chart. */
  readout?: { value: string; trend?: { value: string; direction: "up" | "down" } };
  /** Line/fill color — defaults to the primary coral-red accent everywhere;
   * pass "tangerine" for a page that wants to stand apart from that. */
  tint?: "gold" | "tangerine";
}) {
  const tintColor = tint === "tangerine" ? "var(--tangerine)" : "var(--gold)";
  const gradientId = `${tint}Fill`;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {periodLabel && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--bg-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)]">
            {periodLabel}
            <ChevronDown className="h-3 w-3" />
          </span>
        )}
      </CardHeader>
      {readout && (
        <div className="-mt-2 mb-3 flex items-baseline gap-2">
          <p className="font-display text-2xl font-bold tracking-tight">{readout.value}</p>
          {readout.trend && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-semibold",
                readout.trend.direction === "up" ? "text-[var(--success)]" : "text-[var(--danger)]",
              )}
            >
              {readout.trend.direction === "up" ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <ArrowDownRight className="h-3 w-3" />
              )}
              {readout.trend.value} vs yesterday
            </span>
          )}
        </div>
      )}
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={tintColor} stopOpacity={0.35} />
                <stop offset="100%" stopColor={tintColor} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
            <XAxis dataKey="day" stroke="var(--text-faint)" fontSize={12} />
            <YAxis stroke="var(--text-faint)" fontSize={12} />
            <Tooltip contentStyle={tooltipStyle} />
            <Area
              type="monotone"
              dataKey="sales"
              stroke="var(--gold-soft)"
              fill={`url(#${gradientId})`}
              strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

/** A ranked service mix as a progress-bar list, for the owner dashboard's
 * "popular services" card. */
export function PopularServicesBars({
  data,
  title = "Popular Services",
  footnote,
}: {
  data: { name: string; count: number }[];
  title?: string;
  footnote?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const total = Math.max(1, data.reduce((sum, d) => sum + d.count, 0));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      {data.length === 0 ? (
        <EmptyState
          icon={Scissors}
          title="No service sales yet"
          description="Your top services will appear here once sales come in."
        />
      ) : (
        <ul className="space-y-3">
          {data.map((d, i) => (
            <li key={d.name} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-1.5 font-medium">
                  <Scissors
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: DONUT_COLORS[i % DONUT_COLORS.length] }}
                  />
                  <span className="truncate">{d.name}</span>
                </span>
                <span className="shrink-0 text-[var(--text-muted)]">
                  {d.count} bookings · {Math.round((d.count / total) * 100)}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.round((d.count / max) * 100)}%`,
                    background: DONUT_COLORS[i % DONUT_COLORS.length],
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {footnote && <p className="mt-4 text-xs text-[var(--text-faint)]">{footnote}</p>}
    </Card>
  );
}

export function PeakHoursChart({
  data,
}: {
  data: { hour: string; count: number }[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Peak Hours</CardTitle>
      </CardHeader>
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
            <XAxis dataKey="hour" stroke="var(--text-faint)" fontSize={12} />
            <YAxis stroke="var(--text-faint)" fontSize={12} />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="count" fill="var(--gold)" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
