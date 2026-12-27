"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";

// A rose ramp for the 3 segments — not a 3-hue decorative mix (mustard
// stays reserved for "needs attention" semantics, not chart variety).
const SEGMENT_COLORS = ["var(--gold)", "var(--gold-soft)", "var(--coral-soft)"];

const tooltipStyle = {
  background: "var(--bg-card)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  fontSize: 12,
  color: "var(--text)",
};

/**
 * New vs. existing vs. member customers — derived from fields the CRM
 * already tracks (`visits`, `membership`), not a new segmentation concept:
 * new = first visit, existing = repeat with no membership, member = any paid
 * tier (silver/gold/platinum).
 */
export function CustomerStatsDonut({
  total,
  segments,
}: {
  total: number;
  segments: { label: string; count: number }[];
}) {
  const data = segments.map((s) => ({ name: s.label, value: s.count }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Customer Mix</CardTitle>
      </CardHeader>
      <div className="flex items-center gap-4">
        <div className="relative h-28 w-28 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius="62%"
                outerRadius="100%"
                paddingAngle={2}
                stroke="none"
              >
                {data.map((d, i) => (
                  <Cell key={d.name} fill={SEGMENT_COLORS[i % SEGMENT_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <p className="font-display text-xl font-bold leading-none">{total}</p>
            <p className="text-[10px] text-[var(--text-faint)]">Customers</p>
          </div>
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          {segments.map((s, i) => (
            <div key={s.label} className="flex items-start justify-between gap-2 text-xs">
              <span className="flex min-w-0 items-center gap-1.5">
                <span
                  className="mt-0.5 h-2 w-2 shrink-0 self-start rounded-full"
                  style={{ background: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }}
                />
                <span className="text-[var(--text-muted)]">{s.label}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="w-5 text-right font-semibold">{s.count}</span>
                <span className="w-8 text-right text-[var(--text-muted)]">
                  {total > 0 ? Math.round((s.count / total) * 100) : 0}%
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
