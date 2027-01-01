import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import ReportsContent from "./reports-content";

export const instant = false;
export const metadata = { title: "Reports | OmniSocial" };

export default function AnalyticsReportsPage() {
  return <Suspense fallback={<div className="space-y-6" role="status" aria-label="Loading report"><Skeleton className="h-9 w-40" /><Skeleton className="h-96 w-full rounded-xl" /></div>}><ReportsContent /></Suspense>;
}
