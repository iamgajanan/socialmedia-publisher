"use client";

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import type { DailyPoint } from "@/lib/analytics/daily";

const config = { views: { label: "Views", color: "var(--chart-1)" }, interactions: { label: "Interactions", color: "var(--chart-2)" } } satisfies ChartConfig;
const shortDay = (day: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

export function TrendChart({ points }: { points: DailyPoint[] }) {
  return (
    <div>
      <ul className="mb-4 flex gap-5 text-sm text-muted-foreground">{Object.entries(config).map(([key, item]) => <li key={key} className="flex items-center gap-2"><span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: item.color }} />{item.label}</li>)}</ul>
      <ChartContainer config={config} className="aspect-auto h-72 w-full">
        <LineChart data={points} margin={{ left: 0, right: 12, top: 8 }} accessibilityLayer>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={10} minTickGap={36} tickFormatter={shortDay} />
          <YAxis width={44} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={(value: number) => new Intl.NumberFormat("en-IN", { notation: "compact" }).format(value)} />
          <ChartTooltip content={<ChartTooltipContent labelFormatter={(_, payload) => shortDay(String(payload?.[0]?.payload?.day ?? ""))} />} />
          <Line dataKey="interactions" type="monotone" stroke="var(--color-interactions)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
          <Line dataKey="views" type="monotone" stroke="var(--color-views)" strokeWidth={2.25} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
        </LineChart>
      </ChartContainer>
    </div>
  );
}
