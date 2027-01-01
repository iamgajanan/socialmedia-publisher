"use client";

import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { DailyPoint } from "@/lib/analytics/daily";

export function ReportDownload({ rows }: { rows: DailyPoint[] }) {
  function download() {
    const lines = ["Day,Views,Reach,Interactions,Clicks", ...rows.map((row) => [row.day, row.views, row.reach, row.interactions, row.clicks].join(","))];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `omnisocial-report-${rows[0]?.day ?? "empty"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
  return <Button variant="outline" size="sm" onClick={download}><Download />Download CSV</Button>;
}
